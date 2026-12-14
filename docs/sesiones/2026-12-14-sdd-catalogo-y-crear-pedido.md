# Codex conversation

## User

Antes de comenzar a trabajar, necesito verificar tu configuración en este proyecto.

1. Comprobá si tenés acceso a las skills de OpenSpec instaladas globalmente, especialmente openspec-propose, openspec-apply-change y openspec-explore.
2. Leé AGENTS.md, decisiones.md y openspec/config.yaml.
3. Confirmá que comprendés el flujo de trabajo Spec-Driven Development y TDD establecido por el equipo.
4. Enumerá las especificaciones existentes en OpenSpec.
5. Confirmá que podés trabajar respetando las instrucciones del proyecto.

Por ahora, solamente realizá una inspección de lectura.

No crees especificaciones, no implementes código, no modifiques archivos, no crees ramas y no realices commits.

## Assistant

Voy a leer las instrucciones del proyecto, verificar el acceso a las skills globales y revisar el inventario de OpenSpec. Me limitaré a operaciones de lectura.

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md,AGENTS.md,openspec/config.yaml
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md,AGENTS.md,openspec/config.yaml
        Get-ChildItem openspec -Recurse -File -Force -Name
        Get-ChildItem C:/Users/alefa/.agents/skills/openspec*/SKILL.md | ForEach-Object { $_.FullName; Get-Content $_.FullName -TotalCount 2 }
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
    config.yaml
    changes\archive\.gitkeep
    changes\autorizacion-rol\.openspec.yaml
    changes\autorizacion-rol\design.md
    changes\autorizacion-rol\proposal.md
    changes\autorizacion-rol\tasks.md
    changes\autorizacion-rol\specs\autorizacion\spec.md
    changes\servidor-graphql\.openspec.yaml
    changes\servidor-graphql\design.md
    changes\servidor-graphql\proposal.md
    changes\servidor-graphql\tasks.md
    changes\servidor-graphql\specs\servidor-graphql\spec.md
    changes\sesion\.openspec.yaml
    changes\sesion\proposal.md
    changes\sesion\specs\sesion\spec.md
    specs\.gitkeep
    C:\Users\alefa\.agents\skills\openspec\SKILL.md
    ---
    name: openspec
    C:\Users\alefa\.agents\skills\openspec-apply-change\SKILL.md
    ---
    name: openspec-apply-change
    C:\Users\alefa\.agents\skills\openspec-archive-change\SKILL.md
    ---
    name: openspec-archive-change
    C:\Users\alefa\.agents\skills\openspec-explore\SKILL.md
    ---
    name: openspec-explore
    C:\Users\alefa\.agents\skills\openspec-propose\SKILL.md
    ---
    name: openspec-propose
    C:\Users\alefa\.agents\skills\openspec-sync-specs\SKILL.md
    ---
    name: openspec-sync-specs
    C:\Users\alefa\.agents\skills\openspec-update-change\SKILL.md
    ---
    name: openspec-update-change
    ✓ • 114ms

## Assistant

# Verificación de configuración del proyecto

**Resultado general: configuración verificada correctamente.** Puedo trabajar en el proyecto respetando las instrucciones del equipo.

## 1. Skills globales de OpenSpec ✅

Confirmé el acceso de lectura a las siete skills instaladas en `C:\Users\alefa\.agents\skills\`.

| Skill | Estado |
|---|---|
| `openspec` | ✅ Disponible |
| `openspec-propose` | ✅ Disponible |
| `openspec-apply-change` | ✅ Disponible |
| `openspec-explore` | ✅ Disponible |
| `openspec-archive-change` | ✅ Disponible |
| `openspec-sync-specs` | ✅ Disponible |
| `openspec-update-change` | ✅ Disponible |

Verifiqué la existencia y accesibilidad de sus archivos `SKILL.md`, sin ejecutar sus flujos de trabajo.

## 2. Documentación del proyecto ✅

| Archivo | Estado | Contenido identificado |
|---|---|---|
| `AGENTS.md` | ✅ Leído | Reglas de desarrollo, stack, seguridad y flujo de trabajo. |
| `decisiones.md` | ✅ Leído | 37 decisiones de diseño obligatorias. |
| `openspec/config.yaml` | ✅ Leído | Configuración `spec-driven`, reglas de especificación y TDD. |

## 3. Flujo de trabajo SDD → TDD ✅

Comprendo y respetaré el siguiente orden obligatorio:

1. **Especificación (SDD)**
   - Revisar las decisiones de diseño.
   - Trabajar en `openspec/changes/<cambio>/`.
   - Definir criterios `CA-N` en formato GIVEN / WHEN / THEN.
   - Esperar la aprobación de la especificación antes de implementar.

2. **Tests en rojo (TDD)**
   - Escribir un test por cada criterio de aceptación.
   - Citar el identificador `CA-N` en su nombre.
   - Comprobar que falle antes de implementar.

3. **Implementación en verde**
   - Implementar lo necesario para satisfacer los criterios aprobados.
   - Ejecutar los tests antes de marcar las tareas como completadas.

4. **Refactorización**
   - Refactorizar cuando sea necesario, manteniendo los tests en verde.

### Orden obligatorio de commits

```text
spec: <funcionalidad>
test: <funcionalidad> (rojo)
feat: <funcionalidad> (verde)
refactor: <funcionalidad>
```

También respetaré la regla de nunca modificar un test para hacerlo pasar. Si estuviera incorrecto, primero deberá corregirse la especificación en un commit independiente.

## 4. Especificaciones existentes en OpenSpec ✅

Encontré **tres cambios activos**, cada uno con su correspondiente especificación.

| Cambio | Especificación | Proposal | Design | Tasks |
|---|---|---|---|---|
| `autorizacion-rol` | `autorizacion` | ✅ | ✅ | ✅ |
| `servidor-graphql` | `servidor-graphql` | ✅ | ✅ | ✅ |
| `sesion` | `sesion` | ✅ | — | — |

### Ubicación de las especificaciones

- [autorizacion-rol](openspec/changes/autorizacion-rol/specs/autorizacion/spec.md)
- [servidor-graphql](openspec/changes/servidor-graphql/specs/servidor-graphql/spec.md)
- [sesion](openspec/changes/sesion/specs/sesion/spec.md)

### Estado del inventario

| Categoría | Cantidad |
|---|---:|
| Cambios activos | 3 |
| Especificaciones dentro de cambios activos | 3 |
| Especificaciones consolidadas en `openspec/specs/` | 0 |
| Cambios archivados | 0 |

La existencia de estos archivos no permite confirmar por sí sola que las especificaciones estén aprobadas. No asumiré su aprobación.

## 5. Compromiso con las instrucciones del proyecto ✅

Confirmo que puedo trabajar respetando las siguientes condiciones:

- **Arquitectura:** Node 22, TypeScript estricto sin `any`, Apollo Server 4, Express y GraphQL 16.
- **Esquema:** `src/graphql/schema.graphql` como fuente de verdad, sin modificarlo sin una especificación aprobada.
- **Validación:** Zod dentro de los resolvers de mutación.
- **Seguridad:** SQL parametrizado, autorización en cada resolver sensible y errores controlados en castellano.
- **Diseño:** resolvers delgados, lógica de negocio en servicios y DataLoaders por request.
- **Compatibilidad:** preservar el funcionamiento del frontend existente.
- **Dependencias:** solicitar autorización antes de incorporar dependencias fuera del stack.
- **Alcance:** respetar las 37 decisiones de diseño y consultar ante cualquier contradicción.
- **Idioma:** artefactos en castellano, respetando las excepciones definidas en OpenSpec.

Tengo identificados los comandos de verificación obligatorios:

```bash
docker compose exec app npm test
docker compose exec app npm run test:seguridad
docker compose exec app npm run check:security
```

## 6. Integridad del proyecto ✅

La inspección fue exclusivamente de lectura.

- No creé especificaciones.
- No implementé código.
- No modifiqué archivos.
- No creé ramas.
- No realicé commits.
- No ejecuté tests ni comandos de modificación de OpenSpec.

El entorno aislado presentó un inconveniente de permisos al iniciar PowerShell, que se resolvió mediante la autorización para ejecutar las consultas de lectura.

**Estoy listo para trabajar bajo el flujo SDD → TDD establecido por el equipo, a la espera de tu próxima instrucción.**

## User

Creá el change catalogo-productos en la rama feat/catalogo-productos (TP final Cafetería Origen, GraphQL), utilizando openspec-propose.

Leé AGENTS.md, decisiones.md, openspec/config.yaml y src/graphql/schema.graphql antes de hacer nada. Revisá los servicios y tests existentes de productos.

Alcance: funcionalidades 2 y 3 de la consigna.

- productos con filtros opcionales y combinables por tipo, origen, texto y precio máximo, con consultas parametrizadas.
- producto(id), que devuelve null si no existe.
- Precio calculado mediante calcularPrecio.
- Límite de resultados según decisiones.md.

Generá proposal.md, design.md, spec.md y tasks.md. Seguí la estructura de autorizacion-rol y el flujo SDD→TDD de AGENTS.md, con criterios CA-N y tareas de test en rojo antes de cada implementación.

Validá el change con OpenSpec.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no modifiques el schema ni otras funcionalidades. No hagas commits ni marques tasks.md.

## Assistant

Voy a leer los cuatro archivos indicados y usar `openspec-propose` para preparar el cambio. Primero revisaré la rama, los servicios y los tests existentes. Dejaré los artefactos pendientes de aprobación manual.

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/config.yaml,src/graphql/schema.graphql
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/config.yaml,src/graphql/schema.graphql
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
    # Las decisiones de diseño que justifican cada parte están en decisiones.md.
    
    # ---------- Enums ----------
    
    enum TipoProducto {
      EXPRESO
      FILTRADO
      PASTELERIA
    }
    
    enum EstadoPedido {
      PENDIENTE
      EN_PREPARACION
      LISTO
      ENTREGADO
      CANCELADO
    }
    
    enum Rol {
      ADMIN
      BARISTA
      MOZO
      CLIENTE
    }
    
    # ---------- Catálogo ----------
    
    type Variedad {
      nombre: String!
      descripcion: String!
    }
    
    type Producto {
      id: ID!
      tipo: TipoProducto!
      nombre: String!
      tamanio: String
      gramosCafe: Int
      variedad: Variedad
      precioBase: Int!
      precioPorGramo: Int!
      descripcion: String
      precio: Int!                    # resultado de calcularPrecio(), en pesos
    }
    
    # ---------- Pedidos y mesas ----------
    
    type ItemPedido {
      producto: Producto!
      cantidad: Int!
      subtotal: Int!
    }
    
    type Mesa {
      numero: Int!
      pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    }
    
    type Pedido {
      id: ID!
      mesa: Mesa                      # null = para retirar en la barra
      cliente: String                 # solo BARISTA, MOZO, ADMIN
      estado: EstadoPedido!
      items: [ItemPedido!]!
      total: Int!
      creadoEn: String!
    }
    
    # ---------- Reseñas y usuarios ----------
    
    type Resena {
      id: ID!
      autor: String!
      texto: String!
      puntaje: Int!
      creadaEn: String!
    }
    
    type Usuario {
      id: ID!
      usuario: String!
      nombre: String
      rol: Rol!
    }
    
    # ---------- Reportes (ADMIN) ----------
    
    type Facturacion {
      facturado: Int!
      pedidos: Int!
    }
    
    type CantidadPorTipo {
      tipo: TipoProducto!
      unidades: Int!
    }
    
    type ProductoMasVendido {
      id: ID!
      nombre: String!
      tipo: TipoProducto!
      unidades: Int!
    }
    
    type ReporteOrigen {
      variedad: String!
      producto: String!
      unidades: Int!
      facturado: Int!
    }
    
    # ---------- Diagnóstico (ADMIN) ----------
    
    type ResultadoPing {
      comando: String!
      salida: String
      error: String
    }
    
    # ---------- Inputs ----------
    
    input FiltroProductos {
      tipo: TipoProducto
      origen: String
      texto: String
      precioMax: Int
    }
    
    input ItemPedidoInput {
      productoId: ID!
      cantidad: Int!                  # entero entre 1 y 20
    }
    
    input NuevoPedidoInput {
      mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
      cliente: String                 # 1 a 100 caracteres
      items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
    }
    
    input NuevoProductoInput {
      tipo: TipoProducto!
      nombre: String!
      tamanio: String
      gramosCafe: Int
      variedad: String
      precioBase: Int!
      precioPorGramo: Int!
      descripcion: String
      activo: Boolean
    }
    
    input ActualizarProductoInput {
      tipo: TipoProducto
      nombre: String
      tamanio: String
      gramosCafe: Int
      variedad: String
      precioBase: Int
      precioPorGramo: Int
      descripcion: String
      activo: Boolean
    }
    
    input ActualizarUsuarioInput {
      usuario: String
      nombre: String
      contrasena: String
      # El rol NO va acá. Se cambia en cambiarRol.
    }
    
    # ---------- Queries ----------
    
    type Query {
      # Públicas
      productos(filtro: FiltroProductos, limit: Int = 50): [Producto!]!
      producto(id: ID!): Producto                       # null si no existe
      variedades: [Variedad!]!
      pedido(id: ID!): Pedido                           # consultable sin login
      resenas(limit: Int = 50): [Resena!]!
      yo: Usuario                                       # null si no hay sesión
    
      # BARISTA, MOZO, ADMIN
      pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    
      # ADMIN
      usuarios: [Usuario!]!
      reportePorOrigen(origen: String, desde: String, hasta: String): [ReporteOrigen!]!
      facturacion(desde: String, hasta: String): Facturacion!
      cantidadVendidaPorTipo(desde: String, hasta: String): [CantidadPorTipo!]!
      masVendido(desde: String, hasta: String): ProductoMasVendido   # null si no hay ventas
      ticketPromedio(desde: String, hasta: String): Int!
    }
    
    # ---------- Mutations ----------
    
    type Mutation {
      # Sesión
      login(usuario: String!, contrasena: String!): Usuario!
      logout: Boolean!
      cambiarMiContrasena(nueva: String!): Usuario!       # sesión obligatoria
    
      # Pedidos
      crearPedido(input: NuevoPedidoInput!): Pedido!
      cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!   # BARISTA, ADMIN
    
      # Reseñas
      crearResena(texto: String!, puntaje: Int!): Resena!              # sesión obligatoria
      eliminarResena(id: ID!): Boolean!                                # ADMIN
    
      # Productos (ADMIN)
      crearProducto(input: NuevoProductoInput!): Producto!
      actualizarProducto(id: ID!, input: ActualizarProductoInput!): Producto!
      eliminarProducto(id: ID!): Boolean!
    
      # Usuarios (ADMIN)
      cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!     # nadie puede cambiarse su propio rol
      actualizarUsuario(id: ID!, input: ActualizarUsuarioInput!): Usuario!
    
      # Diagnóstico (ADMIN)
      probarConexion(host: String!): ResultadoPing!       # host validado con lista blanca
    }
    ✓ • 103ms

## Activity

    $ Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-propose/SKILL.md; git status -sb; git branch --list '*catalogo*'; rg --files | Select-String 'producto|catalogo|consigna|test.*ts$'; Get-Command openspec
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-propose/SKILL.md; git status -sb; git branch --list '*catalogo*'; rg --files | Select-String 'producto|catalogo|consigna|test.*ts$'; Get-Command openspec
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
    ## feat/catalogo-productos
    * feat/catalogo-productos
    
    tests\sesion-expiracion.test.ts
    tests\seguridad.test.ts
    tests\seguridad-login.test.ts
    tests\seguridad-fuerza-bruta.test.ts
    tests\reportes.test.ts
    tests\productos.test.ts
    tests\pedidos.test.ts
    tests\helpers.ts
    tests\catalogo-seguridad.test.ts
    tests\autorizacion.test.ts
    tests\auth.test.ts
    src\catalogo.ts
    src\services\catalogo.service.ts
    src\routes\productos.routes.ts
    src\graphql\resolvers\producto.ts
    
    Path               : C:\Users\alefa\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.22_Microsoft.Winget.Source_8w
                         ekyb3d8bbwe\node-v22.23.2-win-x64\openspec.ps1
    Definition         : C:\Users\alefa\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.22_Microsoft.Winget.Source_8w
                         ekyb3d8bbwe\node-v22.23.2-win-x64\openspec.ps1
    Source             : C:\Users\alefa\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.22_Microsoft.Winget.Source_8w
                         ekyb3d8bbwe\node-v22.23.2-win-x64\openspec.ps1
    Visibility         : Public
    ScriptBlock        : #!/usr/bin/env pwsh
                         $basedir=Split-Path $MyInvocation.MyCommand.Definition -Parent
    
                         $exe=""
                         if ($PSVersionTable.PSVersion -lt "6.0" -or $IsWindows) {
                           # Fix case when both the Windows and Linux builds of Node
                           # are installed in the same directory
                           $exe=".exe"
                         }
                         $ret=0
                         if (Test-Path "$basedir/node$exe") {
                           # Support pipeline input
                           if ($MyInvocation.ExpectingInput) {
                             $input | & "$basedir/node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js"
                         $args
                           } else {
                             & "$basedir/node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js" $args
                           }
                           $ret=$LASTEXITCODE
                         } else {
                           # Support pipeline input
                           if ($MyInvocation.ExpectingInput) {
                             $input | & "node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js" $args
                           } else {
                             & "node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js" $args
                           }
                           $ret=$LASTEXITCODE
                         }
                         exit $ret
    
    OutputType         : {}
    ScriptContents     : #!/usr/bin/env pwsh
                         $basedir=Split-Path $MyInvocation.MyCommand.Definition -Parent
    
                         $exe=""
                         if ($PSVersionTable.PSVersion -lt "6.0" -or $IsWindows) {
                           # Fix case when both the Windows and Linux builds of Node
                           # are installed in the same directory
                           $exe=".exe"
                         }
                         $ret=0
                         if (Test-Path "$basedir/node$exe") {
                           # Support pipeline input
                           if ($MyInvocation.ExpectingInput) {
                             $input | & "$basedir/node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js"
                         $args
                           } else {
                             & "$basedir/node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js" $args
                           }
                           $ret=$LASTEXITCODE
                         } else {
                           # Support pipeline input
                           if ($MyInvocation.ExpectingInput) {
                             $input | & "node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js" $args
                           } else {
                             & "node$exe"  "$basedir/node_modules/@fission-ai/openspec/bin/openspec.js" $args
                           }
                           $ret=$LASTEXITCODE
                         }
                         exit $ret
    
    OriginalEncoding   : System.Text.SBCSCodePageEncoding
    Name               : openspec.ps1
    CommandType        : ExternalScript
    Version            :
    ModuleName         :
    Module             :
    RemotingCapability : PowerShell
    Parameters         : {}
    ParameterSets      : {}
    HelpUri            :
    
    
    
    ✓ • 1.00s

## Activity

    $ openspec list --json; openspec instructions create --json; Get-Content -Encoding UTF8 src/graphql/resolvers/producto.ts,src/services/catalogo.service.ts,src/catalogo.ts; rg -n 'test\(|it\(|describe\(' tests/productos.test.ts tests/catalogo-seguridad.test.ts; rg --no-filename '^#' openspec/changes/autorizacion-rol | Select-Object -First 45
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ openspec list --json; openspec instructions create --json; Get-Content -Encoding UTF8 src/graphql/resolvers/producto.ts,src/services/catalogo.service.ts,src/catalogo.ts; rg -n 'test\(|it\(|describe\(' tests/productos.test.ts tests/catalogo-seguridad.test.ts; rg --no-filename '^#' openspec/changes/autorizacion-rol | Select-Object -First 45
    {
      "changes": [
        {
          "name": "sesion",
          "completedTasks": 0,
          "totalTasks": 0,
          "lastModified": "2026-12-14T15:25:36.626Z",
          "status": "no-tasks"
        },
        {
          "name": "servidor-graphql",
          "completedTasks": 1,
          "totalTasks": 30,
          "lastModified": "2026-12-14T15:25:36.624Z",
          "status": "in-progress"
        },
        {
          "name": "autorizacion-rol",
          "completedTasks": 16,
          "totalTasks": 16,
          "lastModified": "2026-12-14T15:25:36.620Z",
          "status": "complete"
        }
      ],
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    {
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.\n",
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    import * as db from '../db';
    import { calcularPrecio } from '../catalogo';
    import type { DatosProducto, Producto, ProductoConPrecio } from '../tipos';
    
    /** Filtros del menú, tal como llegan en la query string. */
    export interface FiltrosCatalogo {
      tipo?: string;
      variedad?: string;
      q?: string;
    }
    
    /** Datos que manda el panel de administración al crear o editar. */
    export type DatosProductoEntrada = Partial<DatosProducto> & { activo?: boolean };
    
    /** Id tal como llega en la URL (texto) o ya convertido. */
    type Id = number | string;
    
    /**
     * Servicio de catálogo.
     *
     * -----------------------------------------------------------------------------
     * FALLA — Inyección SQL (OWASP A03:2021)
     * -----------------------------------------------------------------------------
     * Los filtros del catálogo (tipo, variedad, búsqueda) se concatenan en el
     * texto SQL. Un valor con comillas rompe la consulta y permite modificar su
     * lógica: ampliar el conjunto de resultados, leer otras tablas mediante UNION
     * o incluso borrar datos.
     *
     * Corrección: consultas parametrizadas con $1, $2, ... y listas blancas
     * (validar que `tipo` sea uno de los valores conocidos antes de usarlo).
     * -----------------------------------------------------------------------------
     */
    
    /** Lista productos aplicando los filtros del menú. */
    export async function listar(
      filtros: FiltrosCatalogo = {}
    ): Promise<ProductoConPrecio[]> {
      const { tipo, variedad, q } = filtros;
    
      let sql = 'SELECT * FROM productos WHERE activo = true';
      const parametros: unknown[] = [];
    
      if (tipo) {
        parametros.push(tipo);
        sql += ` AND tipo = $${parametros.length}`;
      }
    
      if (variedad) {
        parametros.push(variedad);
        sql += ` AND variedad = $${parametros.length}`;
      }
    
      if (q) {
        parametros.push(`%${q}%`);
        sql += ` AND (nombre ILIKE $${parametros.length} OR descripcion ILIKE $${parametros.length})`;
      }
    
      sql += ' ORDER BY tipo, variedad NULLS FIRST, id';
    
      const { rows } = await db.query<Producto>(sql, parametros);
    
      return rows.map((p) => ({
        ...p,
        precio: calcularPrecio(p),
      }));
    }
    
    /** Obtiene un producto por id. */
    export async function obtener(id: Id): Promise<ProductoConPrecio | null> {
      const idNumero = Number(id);
    
      if (!Number.isSafeInteger(idNumero) || idNumero <= 0) {
        return null;
      }
    
      const { rows } = await db.query<Producto>(
        'SELECT * FROM productos WHERE id = $1',
        [idNumero]
      );
    
      if (!rows[0]) return null;
    
      return {
        ...rows[0],
        precio: calcularPrecio(rows[0]),
      };
    }
    
    /** Crea un producto nuevo. */
    export async function crear(datos: DatosProductoEntrada): Promise<Producto> {
      const { rows } = await db.query<Producto>(
        `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          datos.nombre,
          datos.tipo,
          datos.variedad || null,
          datos.tamano || null,
          datos.gramos ?? null,
          datos.precio_base ?? 0,
          datos.precio_por_gramo ?? 0,
          datos.descripcion || '',
        ]
      );
      return rows[0];
    }
    
    /** Actualiza un producto. */
    export async function actualizar(id: Id, datos: DatosProductoEntrada): Promise<Producto | null> {
      const { rows } = await db.query<Producto>(
        `UPDATE productos
            SET nombre = $1, tipo = $2, variedad = $3, tamano = $4, gramos = $5,
                precio_base = $6, precio_por_gramo = $7, descripcion = $8, activo = $9
          WHERE id = $10
          RETURNING *`,
        [
          datos.nombre,
          datos.tipo,
          datos.variedad || null,
          datos.tamano || null,
          datos.gramos ?? null,
          datos.precio_base ?? 0,
          datos.precio_por_gramo ?? 0,
          datos.descripcion || '',
          datos.activo !== false,
          id,
        ]
      );
      return rows[0] || null;
    }
    
    /** Elimina (desactiva) un producto. */
    export async function eliminar(id: Id): Promise<Producto | null> {
      const { rows } = await db.query<Producto>(
        'UPDATE productos SET activo = false WHERE id = $1 RETURNING *',
        [id]
      );
      return rows[0] || null;
    }
    
    /** Lista las variedades disponibles en el catálogo. */
    export async function variedades(): Promise<string[]> {
      const { rows } = await db.query<{ variedad: string }>(
        "SELECT DISTINCT variedad FROM productos WHERE variedad IS NOT NULL ORDER BY variedad"
      );
      return rows.map((r) => r.variedad);
    }
    /**
     * Catálogo de la Cafetería Origen.
     *
     * Tabla de precios tomada de la consigna del parcial:
     *   Expreso  -> precioBase 2500   |  Pocillo 18g · Mediano 27g · Taza grande 36g
     *   Filtrado -> precioBase 3200   |  Pocillo  6g · Mediano 15g · Taza grande 25g
     *   Pastelería -> Muffin 2500 · Torta selva negra 4200
     *
     * Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240
     * Precio final de un café = gramos x precioPorGramo + precioBase
     */
    
    import type { DatosProducto, Numerico, TipoProducto, Variedad } from './tipos';
    
    interface Tamano {
      tamano: string;
      gramos: number;
    }
    
    export const PRECIO_POR_GRAMO: Record<Variedad, number> = {
      Brasil: 140,
      Colombia: 180,
      'Etiopía': 240,
    };
    
    export const NOTAS_ORIGEN: Record<Variedad, string> = {
      Brasil: 'Acidez baja, cuerpo denso, notas de avellana.',
      Colombia: 'Acidez media, cuerpo equilibrado, notas cítricas y florales.',
      'Etiopía': 'Acidez muy viva, cuerpo ligero, notas frutales.',
    };
    
    const TAMANOS_EXPRESO: Tamano[] = [
      { tamano: 'Pocillo', gramos: 18 },
      { tamano: 'Mediano', gramos: 27 },
      { tamano: 'Taza grande', gramos: 36 },
    ];
    
    const TAMANOS_FILTRADO: Tamano[] = [
      { tamano: 'Pocillo', gramos: 6 },
      { tamano: 'Mediano', gramos: 15 },
      { tamano: 'Taza grande', gramos: 25 },
    ];
    
    function construirCatalogo(): DatosProducto[] {
      const productos: DatosProducto[] = [];
    
      const cafes: [TipoProducto, number, Tamano[]][] = [
        ['espresso', 2500, TAMANOS_EXPRESO],
        ['filtrado', 3200, TAMANOS_FILTRADO],
      ];
    
      for (const [tipo, base, tamanos] of cafes) {
        for (const variedad of Object.keys(PRECIO_POR_GRAMO) as Variedad[]) {
          for (const t of tamanos) {
            const precioPorGramo = PRECIO_POR_GRAMO[variedad];
            const nombre = `${tipo === 'espresso' ? 'Espresso' : 'Filtrado'} ${t.tamano} ${variedad}`;
            productos.push({
              nombre,
              tipo,
              variedad,
              tamano: t.tamano,
              gramos: t.gramos,
              precio_base: base,
              precio_por_gramo: precioPorGramo,
              descripcion: `${t.gramos} g de café ${variedad}. ${NOTAS_ORIGEN[variedad]}`,
            });
          }
        }
      }
    
      productos.push({
        nombre: 'Muffin de chocolate',
        tipo: 'pasteleria',
        variedad: null,
        tamano: null,
        gramos: null,
        precio_base: 2500,
        precio_por_gramo: 0,
        descripcion: 'Muffin recién horneado con chips de chocolate.',
      });
    
      productos.push({
        nombre: 'Porción de torta selva negra',
        tipo: 'pasteleria',
        variedad: null,
        tamano: null,
        gramos: null,
        precio_base: 4200,
        precio_por_gramo: 0,
        descripcion: 'Porción de torta selva negra con crema y cereza.',
      });
    
      return productos;
    }
    
    /**
     * Calcula el precio final de un producto.
     * Regla: costo del café (gramos x precio por gramo) + precio base.
     */
    export function calcularPrecio(producto: {
      gramos: number | null;
      precio_por_gramo: Numerico;
      precio_base: Numerico;
    }): number {
      const gramos = Number(producto.gramos || 0);
      const precioPorGramo = Number(producto.precio_por_gramo || 0);
      const precioBase = Number(producto.precio_base || 0);
      return gramos * precioPorGramo + precioBase;
    }
    
    export const CATALOGO = construirCatalogo();
    tests/catalogo-seguridad.test.ts:6:test('RED - el filtro tipo no permite inyeccion SQL', async () => {
    tests/catalogo-seguridad.test.ts:18:test('RED - obtener no permite inyeccion SQL en el ID', async () => {
    tests/productos.test.ts:6:describe('Catálogo de productos', () => {
    tests/productos.test.ts:11:  test('GET /api/productos devuelve el catálogo completo', async () => {
    tests/productos.test.ts:18:  test('el catálogo incluye café de los tres orígenes y pastelería', async () => {
    tests/productos.test.ts:28:  test('GET /api/productos?tipo=espresso devuelve los 9 espressos', async () => {
    tests/productos.test.ts:35:  test('GET /api/productos?tipo=pasteleria devuelve 2 productos', async () => {
    tests/productos.test.ts:41:  test('GET /api/productos?variedad=Colombia filtra por origen', async () => {
    tests/productos.test.ts:48:  test('el precio final se calcula como costo del café + precio base', async () => {
    tests/productos.test.ts:56:  test('los precios del parcial se respetan en todo el catálogo', async () => {
    tests/productos.test.ts:69:  test('GET /api/productos/:id devuelve un producto', async () => {
    tests/productos.test.ts:78:  test('GET /api/productos/:id inexistente devuelve 404', async () => {
    # Tasks
    ## 1. Preparación
    ## 2. Contexto de la sesión
    ## 3. Funciones de autorización
    ## 4. formatError
    ## 5. Verificación final
    ## Workflow follow-up
    # Design
    ## Context
    ## Goals / Non-Goals
    ## Decisions
    ### 1. Contexto de la sesión en `contexto.ts`
    ### 2. Funciones de autorización en `seguridad.ts`
    ### 3. Restricciones de implementación
    ### 4. Mensajes de error (dec. 30)
    ### 5. `formatError` (dec. 31)
    ### 6. Tests de este change: solo unitarios
    ## Risks / Trade-offs
    ## Open Questions
    # Proposal
    ## Why
    ## What Changes
    ## Capabilities
    ### New Capabilities
    ### Modified Capabilities
    ## Impact
    # Spec Delta
    ## Purpose
    ## ADDED Requirements
    ### Requirement: Listado de pedidos restringido a BARISTA, MOZO y ADMIN
    #### Scenario: CA-1 rechaza pedidos sin sesión con UNAUTHENTICATED
    #### Scenario: CA-2 rechaza pedidos con rol CLIENTE con FORBIDDEN
    #### Scenario: CA-3 devuelve pedidos a un usuario con rol BARISTA
    #### Scenario: CA-4 devuelve pedidos a un usuario con rol MOZO
    #### Scenario: CA-5 devuelve lista vacía cuando no hay pedidos
    ### Requirement: Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN
    #### Scenario: CA-6 oculta cliente a un visitante sin sesión
    #### Scenario: CA-7 oculta cliente a un usuario con rol CLIENTE
    #### Scenario: CA-8 muestra cliente a un usuario con rol BARISTA
    #### Scenario: CA-9 muestra cliente a un usuario con rol ADMIN
    ### Requirement: Operaciones públicas
    #### Scenario: CA-10 crearPedido sin sesión, sin mesaId y sin cliente
    #### Scenario: CA-11 yo devuelve null sin sesión
    ### Requirement: Operaciones con sesión y cualquier rol
    #### Scenario: CA-12 rechaza crearResena sin sesión con UNAUTHENTICATED
    ✓ • 1.94s

## Activity

    $ Get-Content -Encoding UTF8 src/catalogo.ts,tests/catalogo-seguridad.test.ts; rg -n 'limit|precioMax|productos\(' openspec/changes/servidor-graphql README.md; Get-ChildItem src/graphql/resolvers | Select-Object Name,Length
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 src/catalogo.ts,tests/catalogo-seguridad.test.ts; rg -n 'limit|precioMax|productos\(' openspec/changes/servidor-graphql README.md; Get-ChildItem src/graphql/resolvers | Select-Object Name,Length
    /**
     * Catálogo de la Cafetería Origen.
     *
     * Tabla de precios tomada de la consigna del parcial:
     *   Expreso  -> precioBase 2500   |  Pocillo 18g · Mediano 27g · Taza grande 36g
     *   Filtrado -> precioBase 3200   |  Pocillo  6g · Mediano 15g · Taza grande 25g
     *   Pastelería -> Muffin 2500 · Torta selva negra 4200
     *
     * Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240
     * Precio final de un café = gramos x precioPorGramo + precioBase
     */
    
    import type { DatosProducto, Numerico, TipoProducto, Variedad } from './tipos';
    
    interface Tamano {
      tamano: string;
      gramos: number;
    }
    
    export const PRECIO_POR_GRAMO: Record<Variedad, number> = {
      Brasil: 140,
      Colombia: 180,
      'Etiopía': 240,
    };
    
    export const NOTAS_ORIGEN: Record<Variedad, string> = {
      Brasil: 'Acidez baja, cuerpo denso, notas de avellana.',
      Colombia: 'Acidez media, cuerpo equilibrado, notas cítricas y florales.',
      'Etiopía': 'Acidez muy viva, cuerpo ligero, notas frutales.',
    };
    
    const TAMANOS_EXPRESO: Tamano[] = [
      { tamano: 'Pocillo', gramos: 18 },
      { tamano: 'Mediano', gramos: 27 },
      { tamano: 'Taza grande', gramos: 36 },
    ];
    
    const TAMANOS_FILTRADO: Tamano[] = [
      { tamano: 'Pocillo', gramos: 6 },
      { tamano: 'Mediano', gramos: 15 },
      { tamano: 'Taza grande', gramos: 25 },
    ];
    
    function construirCatalogo(): DatosProducto[] {
      const productos: DatosProducto[] = [];
    
      const cafes: [TipoProducto, number, Tamano[]][] = [
        ['espresso', 2500, TAMANOS_EXPRESO],
        ['filtrado', 3200, TAMANOS_FILTRADO],
      ];
    
      for (const [tipo, base, tamanos] of cafes) {
        for (const variedad of Object.keys(PRECIO_POR_GRAMO) as Variedad[]) {
          for (const t of tamanos) {
            const precioPorGramo = PRECIO_POR_GRAMO[variedad];
            const nombre = `${tipo === 'espresso' ? 'Espresso' : 'Filtrado'} ${t.tamano} ${variedad}`;
            productos.push({
              nombre,
              tipo,
              variedad,
              tamano: t.tamano,
              gramos: t.gramos,
              precio_base: base,
              precio_por_gramo: precioPorGramo,
              descripcion: `${t.gramos} g de café ${variedad}. ${NOTAS_ORIGEN[variedad]}`,
            });
          }
        }
      }
    
      productos.push({
        nombre: 'Muffin de chocolate',
        tipo: 'pasteleria',
        variedad: null,
        tamano: null,
        gramos: null,
        precio_base: 2500,
        precio_por_gramo: 0,
        descripcion: 'Muffin recién horneado con chips de chocolate.',
      });
    
      productos.push({
        nombre: 'Porción de torta selva negra',
        tipo: 'pasteleria',
        variedad: null,
        tamano: null,
        gramos: null,
        precio_base: 4200,
        precio_por_gramo: 0,
        descripcion: 'Porción de torta selva negra con crema y cereza.',
      });
    
      return productos;
    }
    
    /**
     * Calcula el precio final de un producto.
     * Regla: costo del café (gramos x precio por gramo) + precio base.
     */
    export function calcularPrecio(producto: {
      gramos: number | null;
      precio_por_gramo: Numerico;
      precio_base: Numerico;
    }): number {
      const gramos = Number(producto.gramos || 0);
      const precioPorGramo = Number(producto.precio_por_gramo || 0);
      const precioBase = Number(producto.precio_base || 0);
      return gramos * precioPorGramo + precioBase;
    }
    
    export const CATALOGO = construirCatalogo();
    import { test } from 'node:test';
    import assert from 'node:assert/strict';
    
    import { listar, obtener } from '../src/services/catalogo.service';
    
    test('RED - el filtro tipo no permite inyeccion SQL', async () => {
      const tipoMalicioso = "cafe' OR '1'='1";
    
      const productos = await listar({ tipo: tipoMalicioso });
    
      assert.equal(
        productos.length,
        0,
        'El filtro tipo devolvio productos que no coinciden con el valor solicitado'
      );
    });
    
    test('RED - obtener no permite inyeccion SQL en el ID', async () => {
      const idMalicioso = "1' OR '1'='1";
    
      const producto = await obtener(idMalicioso);
    
      assert.equal(
        producto,
        null,
        'Se obtuvo un producto utilizando un ID con inyeccion SQL'
      );
    });
    README.md:140:│   ├── seguridad-login.test.ts      # (aislada: usa el rate limiter)
    openspec/changes/servidor-graphql\tasks.md:87:  - `/graphql` con `express.json({ limit: '100kb' })` y `expressMiddleware(servidor, { context: crearContexto })`, montado después de `helmet` y **antes** del `express.json({ limit: '1mb' })` global.
    openspec/changes/servidor-graphql\design.md:9:- `src/app.ts` registra `express.json({ limit: '1mb' })` y `express.urlencoded()` para toda la app, y al final `rutaNoEncontrada` para `/api` y `manejadorErrores`.
    openspec/changes/servidor-graphql\design.md:44:  2. `app.use('/graphql', express.json({ limit: '100kb' }), expressMiddleware(servidor, { context: crearContexto }))`. Va **antes** del `express.json({ limit: '1mb' })` global. `body-parser` no vuelve a leer un cuerpo que ya se leyó, así que el límite que vale es el del primer parser que corre.
    openspec/changes/servidor-graphql\design.md:120:- **Tamaño del cuerpo (falla 32).** `express.json({ limit: '100kb' })` solo en `/graphql` (sección 1). El resto de la app mantiene `1mb`.
    
    Name        Length
    ----        ------
    .gitkeep         0
    mesa.ts          0
    mutation.ts      0
    pedido.ts        0
    producto.ts      0
    query.ts         0
    reporte.ts       0
    resena.ts        0
    usuario.ts       0
    
    
    ✓ • 113ms

## Assistant

La decisión 9 fija 50 por defecto y máximo 100. ¿Cómo documentamos los demás casos de limit?
- Recortar a 100 si excede, null usa 50, 0 devuelve [], negativos BAD_USER_INPUT
- Rechazar valores fuera de 1 a 100 con BAD_USER_INPUT, null usa 50

El servicio actual lista solo activos, pero obtener(id) también devuelve inactivos. ¿Qué comportamiento querés para producto(id)?
- Conservar el comportamiento de obtener(id)
- Devolver null para inactivos

## Assistant

La rama `feat/catalogo-productos` ya está activa. El servicio parametriza los filtros actuales y usa `calcularPrecio` en ambas consultas. Quedan por definir los casos límite y la visibilidad de productos inactivos. La skill `openspec-propose` pide aclarar estas decisiones antes de crear el cambio porque afectan los criterios de aceptación.

## Activity

    $ Get-Content -Encoding UTF8 tests/productos.test.ts; Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/tasks.md -TotalCount 16; rg -n 'producto|Query' openspec/changes/servidor-graphql/design.md | Select-Object -First 5
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 tests/productos.test.ts; Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/tasks.md -TotalCount 16; rg -n 'producto|Query' openspec/changes/servidor-graphql/design.md | Select-Object -First 5
    import { test, before, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { agente, prepararBase, productoPorNombre } from './helpers';
    import type { ProductoConPrecio } from '../src/tipos';
    
    describe('Catálogo de productos', () => {
      before(async () => {
        await prepararBase();
      });
    
      test('GET /api/productos devuelve el catálogo completo', async () => {
        const res = await agente().get('/api/productos');
        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.body.productos));
        assert.equal(res.body.productos.length, 20, 'el catálogo tiene 20 productos');
      });
    
      test('el catálogo incluye café de los tres orígenes y pastelería', async () => {
        const res = await agente().get('/api/productos');
        const nombres = res.body.productos.map((p: ProductoConPrecio) => p.nombre);
    
        assert.ok(nombres.includes('Espresso Pocillo Colombia'));
        assert.ok(nombres.includes('Filtrado Taza grande Etiopía'));
        assert.ok(nombres.includes('Muffin de chocolate'));
        assert.ok(nombres.includes('Porción de torta selva negra'));
      });
    
      test('GET /api/productos?tipo=espresso devuelve los 9 espressos', async () => {
        const res = await agente().get('/api/productos?tipo=espresso');
        assert.equal(res.status, 200);
        assert.equal(res.body.productos.length, 9);
        assert.ok(res.body.productos.every((p: ProductoConPrecio) => p.tipo === 'espresso'));
      });
    
      test('GET /api/productos?tipo=pasteleria devuelve 2 productos', async () => {
        const res = await agente().get('/api/productos?tipo=pasteleria');
        assert.equal(res.status, 200);
        assert.equal(res.body.productos.length, 2);
      });
    
      test('GET /api/productos?variedad=Colombia filtra por origen', async () => {
        const res = await agente().get('/api/productos?variedad=Colombia');
        assert.equal(res.status, 200);
        assert.equal(res.body.productos.length, 6, '3 tamaños de espresso + 3 de filtrado');
        assert.ok(res.body.productos.every((p: ProductoConPrecio) => p.variedad === 'Colombia'));
      });
    
      test('el precio final se calcula como costo del café + precio base', async () => {
        const res = await agente().get('/api/productos');
        const producto = res.body.productos.find((p: ProductoConPrecio) => p.nombre === 'Espresso Pocillo Brasil');
    
        // 18 g x $140 + $2500 de precio base
        assert.equal(Number(producto.precio), 5020);
      });
    
      test('los precios del parcial se respetan en todo el catálogo', async () => {
        const res = await agente().get('/api/productos');
        const porNombre: Record<string, number> = {};
        res.body.productos.forEach((p: ProductoConPrecio) => { porNombre[p.nombre] = Number(p.precio); });
    
        assert.equal(porNombre['Espresso Pocillo Brasil'], 5020);
        assert.equal(porNombre['Espresso Taza grande Etiopía'], 11140);
        assert.equal(porNombre['Filtrado Pocillo Brasil'], 4040);
        assert.equal(porNombre['Filtrado Taza grande Etiopía'], 9200);
        assert.equal(porNombre['Muffin de chocolate'], 2500);
        assert.equal(porNombre['Porción de torta selva negra'], 4200);
      });
    
      test('GET /api/productos/:id devuelve un producto', async () => {
        const brasil = await productoPorNombre('Espresso Pocillo Brasil');
    
        const res = await agente().get(`/api/productos/${brasil.id}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.id, brasil.id);
        assert.equal(res.body.tipo, 'espresso');
      });
    
      test('GET /api/productos/:id inexistente devuelve 404', async () => {
        const res = await agente().get('/api/productos/99999');
        assert.equal(res.status, 404);
      });
    });
    # Tasks
    
    ## 1. Preparación
    
    - [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y anotar en el PR qué pasa y qué falla antes de este change.
    - [x] 1.2 Verificar que `graphql` 16 esté instalado en el contenedor: `docker compose exec app node -e "console.log(require('graphql/package.json').version)"` imprime 16.x.
    - [x] 1.3 Crear `tests/autorizacion.test.ts` vacío, sin importar `tests/helpers.ts` (design, decisión 6), y agregarlo al script `npm test` en `package.json`. Los tests de este archivo se nombran con el formato `Requisito <nombre exacto del requisito en spec.md>: <comportamiento>`. Verificar que `docker compose exec app npm test` lo ejecute.
    
    ## 2. Contexto de la sesión
    
    - [x] 2.1 Test (rojo): `Requisito Operaciones públicas: el contexto tiene usuario null sin sesión` y `Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión`. La sesión se arma en el `Map` `sesiones` de `src/middleware/sesion.ts`, sin base de datos. Verificar que fallen con `npm test`.
    - [x] 2.2 Implementar `src/graphql/contexto.ts` con `obtenerSesion(req)` (design, decisión 1). Verificar que los tests de 2.1 pasen.
    
    ## 3. Funciones de autorización
    
    - [x] 3.1 Test (rojo): `Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión` (mensaje "Necesitás iniciar sesión.") y `Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión`. Verificar que fallen.
    67:Test en `tests/servidor-graphql.test.ts` (`npm test`), como parte de CA-1: `CA-1: responde la primera petición hecha justo después de crearApp`. El test llama a `crearApp(...)` dentro del propio test y, sin esperar nada, envía `{ __typename }` por POST. Espera 200 y `data.__typename` `"Query"`. Usa una app recién creada porque la app del `export default` ya tuvo tiempo de arrancar cuando se importó el módulo.
    70:- **Primera petición justo después de crear la app: pasa.** Responde `200 {"data":{"__typename":"Query"}}`. `expressMiddleware` espera a que termine el arranque antes de ejecutar la petición, así que no hay carrera.
    93:type Query { usuarioDelContexto: String, falla: String, prohibido: String }
    ✓ • 124ms

## Assistant

Completé la revisión previa en `feat/catalogo-productos`. Antes de crear el cambio, `openspec-propose` pide resolver dos decisiones que afectan los criterios de aceptación.

1. **`limit`**. Propongo recortar valores superiores a 100, usar 50 si llega `null`, devolver `[]` para 0 y rechazar negativos con `BAD_USER_INPUT`.
2. **Productos inactivos**. Propongo conservar el comportamiento actual de `obtener(id)`, que devuelve también los inactivos. El listado seguiría mostrando solo los activos.

¿Aprobás ambas propuestas o preferís otros criterios?

El cambio todavía no se creó ni se validó. No modifiqué archivos ni hice commits.

## User

Prefiero los siguientes criterios:

- limit: aceptar enteros entre 1 y 100. Fuera de ese rango, devolver BAD_USER_INPUT. Si se omite o llega null, usar 50.
- producto(id): devolver null si el producto no existe o está inactivo, manteniendo la coherencia con el listado público.

Documentá estos criterios como decisiones propuestas en design.md para su revisión en el PR.

Continuá con la creación del change catalogo-productos y validalo con OpenSpec.

No implementes código, no escribas tests ni hagas commits.

## Assistant

Voy a documentar ambos criterios como decisiones propuestas para el PR y continuar con `openspec-propose`. Dejaré todas las tareas sin marcar.

## Activity

    $ if ((git branch --show-current) -ne 'feat/catalogo-productos') {throw 'Rama distinta'}; openspec new change catalogo-productos; if ($LASTEXITCODE -ne 0) {exit 1}; openspec status --change catalogo-productos --json; openspec instructions proposal --change catalogo-productos --json
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ if ((git branch --show-current) -ne 'feat/catalogo-productos') {throw 'Rama distinta'}; openspec new change catalogo-productos; if ($LASTEXITCODE -ne 0) {exit 1}; openspec status --change catalogo-productos --json; openspec instructions proposal --change catalogo-productos --json
    - Creating change 'catalogo-productos' with schema 'spec-driven'...
    Created change 'catalogo-productos' at openspec\changes\catalogo-productos/
    Schema: spec-driven
    Next: openspec status --change catalogo-productos
    {
      "changeName": "catalogo-productos",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "changesDir": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\proposal.md",
          "existingOutputPaths": []
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\specs\\**\\*.md",
          "existingOutputPaths": []
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\design.md",
          "existingOutputPaths": []
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\tasks.md",
          "existingOutputPaths": []
        }
      },
      "isPlanningComplete": false,
      "isComplete": false,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "Run openspec instructions proposal --change \"catalogo-productos\" --json before writing that artifact."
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
          "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4"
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
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    {
      "changeName": "catalogo-productos",
      "artifactId": "proposal",
      "schemaName": "spec-driven",
      "changeDir": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos",
      "planningHome": {
        "kind": "repo",
        "root": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "changesDir": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "outputPath": "proposal.md",
      "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\proposal.md",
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
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    ✓ • 2.89s

## Activity

    $ openspec list --specs
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ openspec list --specs
    No specs found.
    ✓ • 945ms

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/proposal.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/proposal.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/proposal.md'), @'
        # Proposal
        
        ## Why
        
        Las funcionalidades 2 y 3 requieren consultar el menú público por GraphQL. El esquema ya declara ambas consultas y el servicio REST resuelve parte de los filtros y el cálculo de precios.
        
        ## What Changes
        
        - Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.
        - Aplicar un límite de 1 a 100, con 50 por defecto y `BAD_USER_INPUT` fuera del rango.
        - Consultar por ID y devolver `null` ante productos ausentes o inactivos.
        - Usar `calcularPrecio` en lista y detalle.
        
        ## Capabilities
        
        ### New Capabilities
        
        - `catalogo-productos` cubre el listado y el detalle públicos de productos.
        
        ### Modified Capabilities
        
        Ninguna.
        
        ## Impact
        
        La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions design --change catalogo-productos --json | ConvertFrom-Json) | Select-Object outputPath,rules,instruction,template | ConvertTo-Json; (openspec instructions specs --change catalogo-productos --json | ConvertFrom-Json) | Select-Object outputPath,rules,instruction,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/proposal.md
        node -e "const f=require('fs'),p=require('path'),r=f.realpathSync('openspec/changes/catalogo-productos');for(const s of ['specs','specs/catalogo-productos','specs/catalogo-productos/spec.md']){const a=p.resolve(r,s);if(f.existsSync(a)&&f.realpathSync(a)!==a)throw Error(a)};console.log(r)"
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/proposal.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/proposal.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/proposal.md'), @'
        # Proposal
        
        ## Why
        
        Las funcionalidades 2 y 3 requieren consultar el menú público por GraphQL. El esquema ya declara ambas consultas y el servicio REST resuelve parte de los filtros y el cálculo de precios.
        
        ## What Changes
        
        - Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.
        - Aplicar un límite de 1 a 100, con 50 por defecto y `BAD_USER_INPUT` fuera del rango.
        - Consultar por ID y devolver `null` ante productos ausentes o inactivos.
        - Usar `calcularPrecio` en lista y detalle.
        
        ## Capabilities
        
        ### New Capabilities
        
        - `catalogo-productos` cubre el listado y el detalle públicos de productos.
        
        ### Modified Capabilities
        
        Ninguna.
        
        ## Impact
        
        La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions design --change catalogo-productos --json | ConvertFrom-Json) | Select-Object outputPath,rules,instruction,template | ConvertTo-Json; (openspec instructions specs --change catalogo-productos --json | ConvertFrom-Json) | Select-Object outputPath,rules,instruction,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/proposal.md
        node -e "const f=require('fs'),p=require('path'),r=f.realpathSync('openspec/changes/catalogo-productos');for(const s of ['specs','specs/catalogo-productos','specs/catalogo-productos/spec.md']){const a=p.resolve(r,s);if(f.existsSync(a)&&f.realpathSync(a)!==a)throw Error(a)};console.log(r)"
    
    id       status
    --       ------
    proposal done
    specs    ready
    design   ready
    tasks    blocked
    
    
    {
        "outputPath":  "design.md",
        "rules":  null,
        "instruction":  "Create the design document that explains HOW to implement the change.\n\nWhen to include design.md (create only if any apply):\n- Cross-cutting change (multiple services/modules) or new architectural pattern\n- New external dependency or significant data model changes\n- Security, performance, or migration complexity\n- Ambiguity that benefits from technical decisions before coding\n\nSections:\n- **Context**: Only the current state and constraints needed to explain the approach. Reference the proposal for motivation instead of restating it (e.g., \"See proposal.md - Why\").\n- **Goals / Non-Goals**: What this design achieves and explicitly excludes. Don\u0027t restate the proposal\u0027s scope - add only design-level boundaries.\n- **Decisions**: Key technical choices with rationale (why X over Y?). Include alternatives considered for each decision.\n- **Risks / Trade-offs**: Known limitations, things that could go wrong. Format: [Risk] → Mitigation\n- **Migration Plan**: Steps to deploy, rollback strategy (if applicable)\n- **Open Questions**: Unknowns that can safely be answered later without\n  changing the specs, the approach, or the task breakdown. Omit if none.\n\nOpen questions are for genuinely deferrable unknowns, not decisions you\nskipped. If a question would change the specs, the chosen approach, or\nthe task breakdown, resolve it now - ask the user instead of guessing.\n\nFocus on architecture and approach, not line-by-line implementation.\nThe proposal covers why and what; design covers how. Reference the\nproposal for motivation and, once written, the specs for requirements -\nif a section would only restate them, point to them instead.\n\nGood design docs explain the \"why\" behind technical decisions.\n",
        "template":  "# Design\n\n## Context\n\n\u003c!-- Current state and constraints that shape the approach. See proposal.md for motivation - don\u0027t restate it --\u003e\n\n## Goals / Non-Goals\n\n**Goals:**\n\u003c!-- What this design aims to achieve --\u003e\n\n**Non-Goals:**\n\u003c!-- What is explicitly out of scope --\u003e\n\n## Decisions\n\n\u003c!-- Key design decisions with rationale and alternatives considered --\u003e\n\n## Risks / Trade-offs\n\n\u003c!-- Known risks and trade-offs --\u003e\n"
    }
    {
        "outputPath":  "specs/**/*.md",
        "rules":  [
                      "Cada requisito tiene al menos un escenario con el encabezado \"#### Scenario: CA-N ...\".",
                      "Los escenarios usan GIVEN, WHEN y THEN.",
                      "Los errores esperados indican su extensions.code."
                  ],
        "instruction":  "Create specification files that define WHAT the system should do.\n\nA spec is a behavior contract, not an implementation plan.\n\nGood spec content:\n- Observable behavior users or downstream systems rely on\n- Inputs, outputs, and error conditions\n- External constraints (security, privacy, reliability, compatibility)\n- Scenarios that can be tested or explicitly validated\n\nAvoid in specs:\n- Internal class/function names\n- Library or framework choices\n- Step-by-step implementation details\n- Detailed execution plans (those belong in design.md or tasks.md)\n\nQuick test: if the implementation can change without changing externally\nvisible behavior, it likely does not belong in the spec.\n\nCreate one spec file per capability listed in the proposal\u0027s Capabilities section.\n`\u003ccapability-path\u003e` is the spec directory relative to `specs/` (for example,\n`user-auth` or `identity/user-auth`). Preserve the full path:\n- New capabilities: use the exact path from the proposal at `specs/\u003ccapability-path\u003e/spec.md`. Any path segment newly introduced in the proposal must be kebab-case. Follow the project\u0027s existing organization; do not add a new domain level when the project uses a flat layout.\n- Modified capabilities: use the exact existing path from `openspec/specs/\u003ccapability-path\u003e/` when creating the delta at `specs/\u003ccapability-path\u003e/spec.md`. Run `openspec list --specs` to confirm that path before writing the delta, appending `--store \"\u003cid\u003e\"` only for a registered standalone store - a mistyped or invented path targets a capability that does not exist rather than the one you meant. Do not move or rename the capability.\n\nWrite the spec files one at a time, so the user sees progress and an\ninterrupted run keeps the files it already wrote:\n- Before writing anything, compare the capabilities the proposal lists\n  with the `specs/\u003ccapability-path\u003e/spec.md` files that already exist,\n  and start with the first capability that has no file. Do not rewrite\n  an existing file unless the user asks you to.\n- Before each file, say in one line which capability you are writing.\n- Write each file as soon as you have drafted it. Do not plan every file\n  before writing the first.\n- Stop when every capability the proposal lists has its file.\n\nThere must be at least one spec file unless the change\u0027s `.openspec.yaml`\nsets `skip_specs: true` (no spec-level behavior change) - `openspec validate`\nrejects a zero-delta change without that marker. If the proposal lists no\ncapabilities and `skip_specs` is not set, revisit the proposal first.\n\nDelta operations (use ## headers):\n- **ADDED Requirements**: New capabilities\n- **MODIFIED Requirements**: Changed behavior - MUST include full updated content\n- **REMOVED Requirements**: Deprecated features - MUST include **Reason** and **Migration**\n- **RENAMED Requirements**: Name changes only - use FROM:/TO: format\n\nFormat requirements:\n- Each requirement: `### Requirement: \u003cname\u003e` followed by description\n- Use SHALL/MUST for normative requirements (avoid should/may)\n- Each scenario: `#### Scenario: \u003cname\u003e` with WHEN/THEN format\n- **CRITICAL**: Scenarios MUST use exactly 4 hashtags (`####`). Using 3 hashtags or bullets will fail silently.\n- Every requirement MUST have at least one scenario.\n- Every scenario MUST have a WHEN/GIVEN step (its trigger) and a THEN step (its outcome). A scenario with only AND lines or plain prose still counts as a scenario, but `openspec validate` flags it as a warning: normal validation still passes, but `openspec validate --strict` fails on it.\n- Keep each requirement\u0027s description (the text between `### Requirement:` and its first scenario) to 500 characters or fewer. `openspec validate` flags longer descriptions in ADDED requirements and in the main spec. This is a warning: normal validation still passes, but `openspec validate --strict` fails on it. When writing a new requirement, state one behavior per requirement: move examples and edge cases into scenarios, and split a requirement that covers several behaviors into separate `### Requirement:` blocks, each with its own scenarios. Under MODIFIED, keep the existing requirement block whole; never split, trim or rewrite existing text just to meet the length. Split an existing long requirement only when the user asks for it, in a change made for that purpose: under MODIFIED, keep its header and every scenario and cut its description down to one behavior without changing its meaning, then add each behavior you removed as its own ADDED requirement with its own scenarios.\n\nNew capabilities only: the delta spec\u0027s first section is `## Purpose` -\none or two sentences (50+ characters, or `openspec validate --strict`\nreports it as too brief) describing what the capability is for. Archive\ncopies it into the main spec it creates; without it the new main spec is\nleft with a `TBD ... Update Purpose after archive` placeholder to fill in\nby hand. Do NOT add `## Purpose` to a delta for an existing capability -\nthat spec already has one and the delta\u0027s is ignored. To change an\nexisting capability\u0027s Purpose - including a leftover `TBD` placeholder -\nedit `\u003cplanningHome.root\u003e/openspec/specs/\u003ccapability-path\u003e/spec.md`\ndirectly. `planningHome.root` comes from the `openspec instructions ...\n--json` response. Always use it rather than a repo-relative path: it\nresolves to the store whenever the change lives in one - whether that\ncame from `--store`, a project `store:` pointer, or a global default\nstore - and to the current repository otherwise. Do not try to work out\nwhich case applies; the field already has.\n\nMODIFIED requirements workflow:\n1. Locate the existing requirement in `\u003cplanningHome.root\u003e/openspec/specs/\u003ccapability-path\u003e/spec.md` (the same store-aware root as above)\n2. Copy the ENTIRE requirement block (from `### Requirement:` through all scenarios)\n3. Paste under `## MODIFIED Requirements` and edit to reflect new behavior\n4. Ensure header text matches exactly (whitespace-insensitive)\n\nCommon pitfall: Using MODIFIED with partial content loses detail at archive time.\nIf adding new concerns without changing existing behavior, use ADDED instead.\n\nExample (a new capability, so its first section is `## Purpose`):\n```\n# Spec Delta\n\n## Purpose\n\nLets users take their data out of the product in a portable format.\n\n## ADDED Requirements\n\n### Requirement: User can export data\nThe system SHALL allow users to export their data in CSV format.\n\n#### Scenario: Successful export\n- **WHEN** user clicks \"Export\" button\n- **THEN** system downloads a CSV file with all user data\n\n## REMOVED Requirements\n\n### Requirement: Legacy export\n**Reason**: Replaced by new export system\n**Migration**: Use new export endpoint at /api/v2/export\n```\n\nSpecs should be testable - each scenario is a potential test case.\n",
        "template":  "# Spec Delta\n\n## Purpose\n\u003c!-- New capabilities only: one or two sentences (50+ characters) on what this capability is for. Delete this section for an existing capability. --\u003e\n\n## ADDED Requirements\n\n### Requirement: \u003c!-- requirement name --\u003e\n\u003c!-- requirement text --\u003e\n\n#### Scenario: \u003c!-- scenario name --\u003e\n- **WHEN** \u003c!-- condition --\u003e\n- **THEN** \u003c!-- expected outcome --\u003e\n"
    }
    # Proposal
    
    ## Why
    
    Las funcionalidades 2 y 3 requieren consultar el menú público por GraphQL. El esquema ya declara ambas consultas y el servicio REST resuelve parte de los filtros y el cálculo de precios.
    
    ## What Changes
    
    - Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.
    - Aplicar un límite de 1 a 100, con 50 por defecto y `BAD_USER_INPUT` fuera del rango.
    - Consultar por ID y devolver `null` ante productos ausentes o inactivos.
    - Usar `calcularPrecio` en lista y detalle.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `catalogo-productos` cubre el listado y el detalle públicos de productos.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\catalogo-productos
    ✓ • 4.67s

## Assistant

Creé `proposal.md`. OpenSpec confirmó que no hay una especificación consolidada para reutilizar. En el diseño voy a separar la consulta pública por ID del acceso compartido con REST para preservar el comportamiento de los demás consumidores.

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/design.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/design.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/design.md'), @'
        # Design
        
        ## Context
        
        El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` valida el ID y permite inactivos. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.
        
        ## Goals / Non-Goals
        
        Reutilizar el servicio y mantener los resolvers delgados y tipados con Code Generator. Quedan fuera las mutaciones, la consulta de variedades, los pedidos, los cambios de esquema, el frontend y la infraestructura de servidor.
        
        ## Decisions
        
        ### 1. Decisión propuesta para revisión en el PR — límite público
        
        Aceptar enteros de 1 a 100 inclusive. Aplicar 50 tanto por omisión como ante `null` explícito, que GraphQL distingue de la omisión. Validar antes de llamar al servicio. Rechazar 0, negativos y valores superiores a 100 con `extensions.code = BAD_USER_INPUT` y el mensaje fijo «Los datos enviados no son válidos.» (decisiones 9, 30 y 31). Recortar el valor ocultaría errores del cliente.
        
        ### 2. Decisión propuesta para revisión en el PR — visibilidad del detalle
        
        Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
        
        ### 3. Filtros y orden
        
        Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Omitir filtros nulos. Combinar con AND, agrupando el OR de texto.
        
        Extender `listar` con precioMax y límite opcionales. Usar fragmentos SQL fijos y parámetros posicionales para todos los valores, incluido LIMIT. Aplicar `COALESCE(gramos, 0) * precio_por_gramo + precio_base <= precioMax` con el máximo como parámetro, incluso si vale cero (decisión 19). Ordenar por tipo, variedad NULLS FIRST e id antes de limitar. Esto evita traer filas de más o descartar coincidencias al recortar en memoria. REST conserva su listado sin límite implícito.
        
        ### 4. Representación común
        
        Reutilizar el precio de `calcularPrecio` del servicio en ambas respuestas. Un adaptador común convierte el tipo al enum, tamano a tamanio, gramos a gramosCafe y los importes a enteros precioBase y precioPorGramo. Conservar id, nombre y descripcion. Formar variedad con nombre y descripción de `NOTAS_ORIGEN` o devolver null si falta variedad (decisiones 20 y 25). Evitar consultas por fila y cálculos duplicados.
        
        ## Risks / Trade-offs
        
        - Divergencia entre SQL y precio mostrado → probar el máximo exacto y un peso menos, con y sin gramos.
        - El catálogo inicial oculta errores de límite → usar más de 100 activos en datos aislados y restaurarlos al terminar.
        - Dependencia de servidor-graphql → verificar la integración antes del ciclo TDD. Una falla de arranque no demuestra un criterio en rojo.
        - Regresión de consumidores compartidos → ejecutar las pruebas REST y de seguridad existentes sin modificarlas.
        
        ## Migration Plan
        
        Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/proposal.md
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/design.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/design.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/design.md'), @'
        # Design
        
        ## Context
        
        El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` valida el ID y permite inactivos. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.
        
        ## Goals / Non-Goals
        
        Reutilizar el servicio y mantener los resolvers delgados y tipados con Code Generator. Quedan fuera las mutaciones, la consulta de variedades, los pedidos, los cambios de esquema, el frontend y la infraestructura de servidor.
        
        ## Decisions
        
        ### 1. Decisión propuesta para revisión en el PR — límite público
        
        Aceptar enteros de 1 a 100 inclusive. Aplicar 50 tanto por omisión como ante `null` explícito, que GraphQL distingue de la omisión. Validar antes de llamar al servicio. Rechazar 0, negativos y valores superiores a 100 con `extensions.code = BAD_USER_INPUT` y el mensaje fijo «Los datos enviados no son válidos.» (decisiones 9, 30 y 31). Recortar el valor ocultaría errores del cliente.
        
        ### 2. Decisión propuesta para revisión en el PR — visibilidad del detalle
        
        Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
        
        ### 3. Filtros y orden
        
        Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Omitir filtros nulos. Combinar con AND, agrupando el OR de texto.
        
        Extender `listar` con precioMax y límite opcionales. Usar fragmentos SQL fijos y parámetros posicionales para todos los valores, incluido LIMIT. Aplicar `COALESCE(gramos, 0) * precio_por_gramo + precio_base <= precioMax` con el máximo como parámetro, incluso si vale cero (decisión 19). Ordenar por tipo, variedad NULLS FIRST e id antes de limitar. Esto evita traer filas de más o descartar coincidencias al recortar en memoria. REST conserva su listado sin límite implícito.
        
        ### 4. Representación común
        
        Reutilizar el precio de `calcularPrecio` del servicio en ambas respuestas. Un adaptador común convierte el tipo al enum, tamano a tamanio, gramos a gramosCafe y los importes a enteros precioBase y precioPorGramo. Conservar id, nombre y descripcion. Formar variedad con nombre y descripción de `NOTAS_ORIGEN` o devolver null si falta variedad (decisiones 20 y 25). Evitar consultas por fila y cálculos duplicados.
        
        ## Risks / Trade-offs
        
        - Divergencia entre SQL y precio mostrado → probar el máximo exacto y un peso menos, con y sin gramos.
        - El catálogo inicial oculta errores de límite → usar más de 100 activos en datos aislados y restaurarlos al terminar.
        - Dependencia de servidor-graphql → verificar la integración antes del ciclo TDD. Una falla de arranque no demuestra un criterio en rojo.
        - Regresión de consumidores compartidos → ejecutar las pruebas REST y de seguridad existentes sin modificarlas.
        
        ## Migration Plan
        
        Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/proposal.md
    
    id       status
    --       ------
    proposal done
    specs    ready
    design   done
    tasks    blocked
    
    
    # Proposal
    
    ## Why
    
    Las funcionalidades 2 y 3 requieren consultar el menú público por GraphQL. El esquema ya declara ambas consultas y el servicio REST resuelve parte de los filtros y el cálculo de precios.
    
    ## What Changes
    
    - Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.
    - Aplicar un límite de 1 a 100, con 50 por defecto y `BAD_USER_INPUT` fuera del rango.
    - Consultar por ID y devolver `null` ante productos ausentes o inactivos.
    - Usar `calcularPrecio` en lista y detalle.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `catalogo-productos` cubre el listado y el detalle públicos de productos.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.
    
    ✓ • 1.01s

## Assistant

Creé `design.md` con las dos decisiones propuestas para el PR. Los tests actuales usan 20 productos, así que voy a especificar escenarios con más de 100 activos para comprobar el valor por defecto y el máximo.

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md'), @'
        # Spec Delta
        
        ## Purpose
        
        Permitir que cualquier visitante consulte el menú activo, encuentre productos por sus características y conozca su precio final.
        
        ## ADDED Requirements
        
        ### Requirement: Listado público de productos
        
        El sistema SHALL listar solo activos sin exigir sesión y permitir cualquier combinación de filtros opcionales.
        
        #### Scenario: CA-1 catálogo sin filtros
        
        - **GIVEN** los 20 productos iniciales y un inactivo
        - **WHEN** un visitante consulta productos sin argumentos
        - **THEN** recibe los 20 activos ordenados por tipo, variedad con nulos primero e ID.
        
        #### Scenario: CA-2 tipo de producto
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se consulta por separado cada tipo EXPRESO, FILTRADO y PASTELERIA
        - **THEN** se reciben respectivamente 9, 9 y 2 productos del tipo solicitado.
        
        #### Scenario: CA-3 origen exacto
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se filtra por origen Colombia
        - **THEN** se reciben solo los 6 cafés de Colombia.
        
        #### Scenario: CA-4 texto en nombre o descripción
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se busca por separado «pOCiLLo» y «CHIPS»
        - **THEN** se reciben los seis pocillos por nombre y solo el muffin por descripción, respectivamente.
        
        #### Scenario: CA-5 precio máximo inclusivo
        
        - **GIVEN** un Espresso Pocillo Brasil de 5020 pesos
        - **WHEN** se consulta con precioMax 5020 y luego 5019
        - **THEN** el espresso aparece solo en la primera lista y ningún resultado supera su máximo.
        
        #### Scenario: CA-6 pastelería sin gramos
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se consulta con precioMax 2500
        - **THEN** solo aparece el muffin con precio 2500.
        
        #### Scenario: CA-7 intersección de filtros
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se combinan EXPRESO, Brasil, texto «café» y precioMax 5020
        - **THEN** solo aparece Espresso Pocillo Brasil.
        
        #### Scenario: CA-8 sin coincidencias
        
        - **GIVEN** el catálogo inicial con precios positivos
        - **WHEN** se indica precioMax 0
        - **THEN** se recibe [] sin errores.
        
        ### Requirement: Límite del listado
        
        El sistema SHALL aplicar el límite después de filtrar y ordenar, usar 50 por defecto y aceptar únicamente enteros de 1 a 100 como valores no nulos.
        
        #### Scenario: CA-9 límite omitido
        
        - **GIVEN** 101 activos
        - **WHEN** se omite limit
        - **THEN** se reciben los primeros 50.
        
        #### Scenario: CA-10 límite nulo
        
        - **GIVEN** 101 activos
        - **WHEN** se envía limit explícitamente null
        - **THEN** se reciben los primeros 50.
        
        #### Scenario: CA-11 mínimo tras filtrar
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se filtra por PASTELERIA con limit 1
        - **THEN** se recibe solo el primer producto de pastelería según el orden del listado.
        
        #### Scenario: CA-12 máximo permitido
        
        - **GIVEN** 101 activos
        - **WHEN** se envía limit 100
        - **THEN** se reciben los primeros 100.
        
        #### Scenario: CA-13 rechazo de limit 0
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** se envía limit 0
        - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
        
        #### Scenario: CA-14 rechazo de limit -1
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** se envía limit -1
        - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
        
        #### Scenario: CA-15 rechazo de limit 101
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** se envía limit 101
        - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
        
        ### Requirement: Detalle público y precio final
        
        El sistema SHALL devolver solo productos activos por ID y usar calcularPrecio en lista y detalle.
        
        #### Scenario: CA-16 detalle de café
        
        - **GIVEN** el ID de Espresso Pocillo Brasil activo
        - **WHEN** un visitante consulta el detalle y la lista
        - **THEN** ambos devuelven el mismo ID, nombre y descripción, EXPRESO, Pocillo, 18 gramos, base 2500, 140 por gramo, precio 5020 y variedad Brasil con la descripción de NOTAS_ORIGEN.
        
        #### Scenario: CA-17 detalle de pastelería
        
        - **GIVEN** el ID del muffin activo
        - **WHEN** se pide producto por ese ID sin sesión
        - **THEN** precio es 2500 y variedad, tamanio y gramosCafe son null.
        
        #### Scenario: CA-18 ID inexistente
        
        - **GIVEN** un ID ausente
        - **WHEN** se consulta producto por ese ID
        - **THEN** data.producto es null sin errores.
        
        #### Scenario: CA-19 producto inactivo
        
        - **GIVEN** un producto retirado
        - **WHEN** se pide su ID sin sesión
        - **THEN** data.producto es null sin errores.
        
        ### Requirement: Parametrización del catálogo
        
        El sistema SHALL enviar los valores a PostgreSQL separados del texto SQL en ambas consultas.
        
        #### Scenario: CA-20 parámetros del listado
        
        - **GIVEN** un registro de las llamadas a la base
        - **WHEN** se combinan EXPRESO, origen Colombia, texto con apóstrofo, precioMax 6000 y limit 7
        - **THEN** tipo, origen, patrón de búsqueda, máximo y límite viajan como parámetros y el texto SQL solo contiene marcadores para esos valores.
        
        #### Scenario: CA-21 parámetro del detalle
        
        - **GIVEN** un registro de las llamadas a la base
        - **WHEN** se consulta un ID numérico válido
        - **THEN** el ID se vincula como parámetro y la consulta exige que el producto esté activo.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions tasks --change catalogo-productos --json | ConvertFrom-Json) | Select-Object outputPath,rules,instruction,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/design.md; Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md'), @'
        # Spec Delta
        
        ## Purpose
        
        Permitir que cualquier visitante consulte el menú activo, encuentre productos por sus características y conozca su precio final.
        
        ## ADDED Requirements
        
        ### Requirement: Listado público de productos
        
        El sistema SHALL listar solo activos sin exigir sesión y permitir cualquier combinación de filtros opcionales.
        
        #### Scenario: CA-1 catálogo sin filtros
        
        - **GIVEN** los 20 productos iniciales y un inactivo
        - **WHEN** un visitante consulta productos sin argumentos
        - **THEN** recibe los 20 activos ordenados por tipo, variedad con nulos primero e ID.
        
        #### Scenario: CA-2 tipo de producto
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se consulta por separado cada tipo EXPRESO, FILTRADO y PASTELERIA
        - **THEN** se reciben respectivamente 9, 9 y 2 productos del tipo solicitado.
        
        #### Scenario: CA-3 origen exacto
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se filtra por origen Colombia
        - **THEN** se reciben solo los 6 cafés de Colombia.
        
        #### Scenario: CA-4 texto en nombre o descripción
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se busca por separado «pOCiLLo» y «CHIPS»
        - **THEN** se reciben los seis pocillos por nombre y solo el muffin por descripción, respectivamente.
        
        #### Scenario: CA-5 precio máximo inclusivo
        
        - **GIVEN** un Espresso Pocillo Brasil de 5020 pesos
        - **WHEN** se consulta con precioMax 5020 y luego 5019
        - **THEN** el espresso aparece solo en la primera lista y ningún resultado supera su máximo.
        
        #### Scenario: CA-6 pastelería sin gramos
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se consulta con precioMax 2500
        - **THEN** solo aparece el muffin con precio 2500.
        
        #### Scenario: CA-7 intersección de filtros
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se combinan EXPRESO, Brasil, texto «café» y precioMax 5020
        - **THEN** solo aparece Espresso Pocillo Brasil.
        
        #### Scenario: CA-8 sin coincidencias
        
        - **GIVEN** el catálogo inicial con precios positivos
        - **WHEN** se indica precioMax 0
        - **THEN** se recibe [] sin errores.
        
        ### Requirement: Límite del listado
        
        El sistema SHALL aplicar el límite después de filtrar y ordenar, usar 50 por defecto y aceptar únicamente enteros de 1 a 100 como valores no nulos.
        
        #### Scenario: CA-9 límite omitido
        
        - **GIVEN** 101 activos
        - **WHEN** se omite limit
        - **THEN** se reciben los primeros 50.
        
        #### Scenario: CA-10 límite nulo
        
        - **GIVEN** 101 activos
        - **WHEN** se envía limit explícitamente null
        - **THEN** se reciben los primeros 50.
        
        #### Scenario: CA-11 mínimo tras filtrar
        
        - **GIVEN** el catálogo inicial
        - **WHEN** se filtra por PASTELERIA con limit 1
        - **THEN** se recibe solo el primer producto de pastelería según el orden del listado.
        
        #### Scenario: CA-12 máximo permitido
        
        - **GIVEN** 101 activos
        - **WHEN** se envía limit 100
        - **THEN** se reciben los primeros 100.
        
        #### Scenario: CA-13 rechazo de limit 0
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** se envía limit 0
        - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
        
        #### Scenario: CA-14 rechazo de limit -1
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** se envía limit -1
        - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
        
        #### Scenario: CA-15 rechazo de limit 101
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** se envía limit 101
        - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
        
        ### Requirement: Detalle público y precio final
        
        El sistema SHALL devolver solo productos activos por ID y usar calcularPrecio en lista y detalle.
        
        #### Scenario: CA-16 detalle de café
        
        - **GIVEN** el ID de Espresso Pocillo Brasil activo
        - **WHEN** un visitante consulta el detalle y la lista
        - **THEN** ambos devuelven el mismo ID, nombre y descripción, EXPRESO, Pocillo, 18 gramos, base 2500, 140 por gramo, precio 5020 y variedad Brasil con la descripción de NOTAS_ORIGEN.
        
        #### Scenario: CA-17 detalle de pastelería
        
        - **GIVEN** el ID del muffin activo
        - **WHEN** se pide producto por ese ID sin sesión
        - **THEN** precio es 2500 y variedad, tamanio y gramosCafe son null.
        
        #### Scenario: CA-18 ID inexistente
        
        - **GIVEN** un ID ausente
        - **WHEN** se consulta producto por ese ID
        - **THEN** data.producto es null sin errores.
        
        #### Scenario: CA-19 producto inactivo
        
        - **GIVEN** un producto retirado
        - **WHEN** se pide su ID sin sesión
        - **THEN** data.producto es null sin errores.
        
        ### Requirement: Parametrización del catálogo
        
        El sistema SHALL enviar los valores a PostgreSQL separados del texto SQL en ambas consultas.
        
        #### Scenario: CA-20 parámetros del listado
        
        - **GIVEN** un registro de las llamadas a la base
        - **WHEN** se combinan EXPRESO, origen Colombia, texto con apóstrofo, precioMax 6000 y limit 7
        - **THEN** tipo, origen, patrón de búsqueda, máximo y límite viajan como parámetros y el texto SQL solo contiene marcadores para esos valores.
        
        #### Scenario: CA-21 parámetro del detalle
        
        - **GIVEN** un registro de las llamadas a la base
        - **WHEN** se consulta un ID numérico válido
        - **THEN** el ID se vincula como parámetro y la consulta exige que el producto esté activo.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions tasks --change catalogo-productos --json | ConvertFrom-Json) | Select-Object outputPath,rules,instruction,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/design.md; Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md
    
    id       status
    --       ------
    proposal done
    specs    done
    design   done
    tasks    ready
    
    
    {
        "outputPath":  "tasks.md",
        "rules":  [
                      "Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N."
                  ],
        "instruction":  "Create the task list that breaks down the implementation work.\n\nBefore writing tasks, check design.md for Open Questions. If any of them\nwould change what gets built, resolve them with the user first - do not\nbake an unstated assumption into the task list.\n\n**IMPORTANT: Follow the template below for tracked tasks.** The apply phase parses\ncheckbox format to track progress. A box holding only `x` counts as done,\nupper or lower case and with any spacing, so `- [ x]` is done too. Every\nother marker, including `- [~]`, `- [-]` and an empty `- []`, reads as\nunfinished. A line with no checkbox is not tracked at all.\n\nGuidelines:\n- Group related tracked tasks under ## numbered headings\n- Each tracked task MUST be a checkbox: `- [ ] X.Y Task description`\n- Tasks should be small enough to complete in one session\n- Order tasks by dependency (what must be done first?)\n- Track implementation and verification work that can be completed before\n  archive. If the requested workflow includes archive or work that requires\n  this change to be archived, preserve those steps as plain bullets in an\n  optional `## Workflow follow-up` section at the end of tasks.md. These\n  bullets are reference information outside tracked task progress.\n- Each task MUST state how to verify completion (a test, command,\n  observable behavior, or delivered artifact). Put the verification in\n  that task\u0027s checkbox description. Use a separate verification task only\n  when it checks broader integration or system behavior that spans\n  multiple implementation tasks.\n- Each task group MUST land the tests and documentation its own work\n  calls for. Do NOT collect testing or documentation into a final group -\n  when a late group first exercises work from an early one, the failures\n  cascade back through every group in between and force rework. A group\n  whose work calls for neither, such as scaffolding or dependency setup,\n  carries neither. A final group is for integration checks only, not for\n  the tests and docs an earlier group owed.\n\nExample:\n```\n# Tasks\n\n## 1. Setup\n\n- [ ] 1.1 Create new module structure and verify expected files are present\n- [ ] 1.2 Add dependencies to package.json and verify package installation succeeds\n\n## 2. Core Implementation\n\n- [ ] 2.1 Implement data export function and verify the export test passes\n- [ ] 2.2 Add CSV formatting utilities and verify unit tests cover quoting and delimiters\n- [ ] 2.3 Document the export API in docs/export.md and verify the documented command runs as written\n```\n\nWhen applicable, append workflow follow-up as plain bullets, for example:\n```\n## Workflow follow-up\n\n- Archive the change after the project\u0027s review requirements are satisfied.\n- Verify the archived result.\n```\n\nReference specs for what needs to be built, design for how to build it.\n",
        "template":  "# Tasks\n\n## 1. \u003c!-- Task Group Name --\u003e\n\n- [ ] 1.1 \u003c!-- Task description --\u003e\n- [ ] 1.2 \u003c!-- Task description --\u003e\n\n## 2. \u003c!-- Task Group Name --\u003e\n\n- [ ] 2.1 \u003c!-- Task description --\u003e\n- [ ] 2.2 \u003c!-- Task description --\u003e\n"
    }
    # Design
    
    ## Context
    
    El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` valida el ID y permite inactivos. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.
    
    ## Goals / Non-Goals
    
    Reutilizar el servicio y mantener los resolvers delgados y tipados con Code Generator. Quedan fuera las mutaciones, la consulta de variedades, los pedidos, los cambios de esquema, el frontend y la infraestructura de servidor.
    
    ## Decisions
    
    ### 1. Decisión propuesta para revisión en el PR — límite público
    
    Aceptar enteros de 1 a 100 inclusive. Aplicar 50 tanto por omisión como ante `null` explícito, que GraphQL distingue de la omisión. Validar antes de llamar al servicio. Rechazar 0, negativos y valores superiores a 100 con `extensions.code = BAD_USER_INPUT` y el mensaje fijo «Los datos enviados no son válidos.» (decisiones 9, 30 y 31). Recortar el valor ocultaría errores del cliente.
    
    ### 2. Decisión propuesta para revisión en el PR — visibilidad del detalle
    
    Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    
    ### 3. Filtros y orden
    
    Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Omitir filtros nulos. Combinar con AND, agrupando el OR de texto.
    
    Extender `listar` con precioMax y límite opcionales. Usar fragmentos SQL fijos y parámetros posicionales para todos los valores, incluido LIMIT. Aplicar `COALESCE(gramos, 0) * precio_por_gramo + precio_base <= precioMax` con el máximo como parámetro, incluso si vale cero (decisión 19). Ordenar por tipo, variedad NULLS FIRST e id antes de limitar. Esto evita traer filas de más o descartar coincidencias al recortar en memoria. REST conserva su listado sin límite implícito.
    
    ### 4. Representación común
    
    Reutilizar el precio de `calcularPrecio` del servicio en ambas respuestas. Un adaptador común convierte el tipo al enum, tamano a tamanio, gramos a gramosCafe y los importes a enteros precioBase y precioPorGramo. Conservar id, nombre y descripcion. Formar variedad con nombre y descripción de `NOTAS_ORIGEN` o devolver null si falta variedad (decisiones 20 y 25). Evitar consultas por fila y cálculos duplicados.
    
    ## Risks / Trade-offs
    
    - Divergencia entre SQL y precio mostrado → probar el máximo exacto y un peso menos, con y sin gramos.
    - El catálogo inicial oculta errores de límite → usar más de 100 activos en datos aislados y restaurarlos al terminar.
    - Dependencia de servidor-graphql → verificar la integración antes del ciclo TDD. Una falla de arranque no demuestra un criterio en rojo.
    - Regresión de consumidores compartidos → ejecutar las pruebas REST y de seguridad existentes sin modificarlas.
    
    ## Migration Plan
    
    Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.
    
    # Spec Delta
    
    ## Purpose
    
    Permitir que cualquier visitante consulte el menú activo, encuentre productos por sus características y conozca su precio final.
    
    ## ADDED Requirements
    
    ### Requirement: Listado público de productos
    
    El sistema SHALL listar solo activos sin exigir sesión y permitir cualquier combinación de filtros opcionales.
    
    #### Scenario: CA-1 catálogo sin filtros
    
    - **GIVEN** los 20 productos iniciales y un inactivo
    - **WHEN** un visitante consulta productos sin argumentos
    - **THEN** recibe los 20 activos ordenados por tipo, variedad con nulos primero e ID.
    
    #### Scenario: CA-2 tipo de producto
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se consulta por separado cada tipo EXPRESO, FILTRADO y PASTELERIA
    - **THEN** se reciben respectivamente 9, 9 y 2 productos del tipo solicitado.
    
    #### Scenario: CA-3 origen exacto
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se filtra por origen Colombia
    - **THEN** se reciben solo los 6 cafés de Colombia.
    
    #### Scenario: CA-4 texto en nombre o descripción
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se busca por separado «pOCiLLo» y «CHIPS»
    - **THEN** se reciben los seis pocillos por nombre y solo el muffin por descripción, respectivamente.
    
    #### Scenario: CA-5 precio máximo inclusivo
    
    - **GIVEN** un Espresso Pocillo Brasil de 5020 pesos
    - **WHEN** se consulta con precioMax 5020 y luego 5019
    - **THEN** el espresso aparece solo en la primera lista y ningún resultado supera su máximo.
    
    #### Scenario: CA-6 pastelería sin gramos
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se consulta con precioMax 2500
    - **THEN** solo aparece el muffin con precio 2500.
    
    #### Scenario: CA-7 intersección de filtros
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se combinan EXPRESO, Brasil, texto «café» y precioMax 5020
    - **THEN** solo aparece Espresso Pocillo Brasil.
    
    #### Scenario: CA-8 sin coincidencias
    
    - **GIVEN** el catálogo inicial con precios positivos
    - **WHEN** se indica precioMax 0
    - **THEN** se recibe [] sin errores.
    
    ### Requirement: Límite del listado
    
    El sistema SHALL aplicar el límite después de filtrar y ordenar, usar 50 por defecto y aceptar únicamente enteros de 1 a 100 como valores no nulos.
    
    #### Scenario: CA-9 límite omitido
    
    - **GIVEN** 101 activos
    - **WHEN** se omite limit
    - **THEN** se reciben los primeros 50.
    
    #### Scenario: CA-10 límite nulo
    
    - **GIVEN** 101 activos
    - **WHEN** se envía limit explícitamente null
    - **THEN** se reciben los primeros 50.
    
    #### Scenario: CA-11 mínimo tras filtrar
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se filtra por PASTELERIA con limit 1
    - **THEN** se recibe solo el primer producto de pastelería según el orden del listado.
    
    #### Scenario: CA-12 máximo permitido
    
    - **GIVEN** 101 activos
    - **WHEN** se envía limit 100
    - **THEN** se reciben los primeros 100.
    
    #### Scenario: CA-13 rechazo de limit 0
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit 0
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    #### Scenario: CA-14 rechazo de limit -1
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit -1
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    #### Scenario: CA-15 rechazo de limit 101
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit 101
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    ### Requirement: Detalle público y precio final
    
    El sistema SHALL devolver solo productos activos por ID y usar calcularPrecio en lista y detalle.
    
    #### Scenario: CA-16 detalle de café
    
    - **GIVEN** el ID de Espresso Pocillo Brasil activo
    - **WHEN** un visitante consulta el detalle y la lista
    - **THEN** ambos devuelven el mismo ID, nombre y descripción, EXPRESO, Pocillo, 18 gramos, base 2500, 140 por gramo, precio 5020 y variedad Brasil con la descripción de NOTAS_ORIGEN.
    
    #### Scenario: CA-17 detalle de pastelería
    
    - **GIVEN** el ID del muffin activo
    - **WHEN** se pide producto por ese ID sin sesión
    - **THEN** precio es 2500 y variedad, tamanio y gramosCafe son null.
    
    #### Scenario: CA-18 ID inexistente
    
    - **GIVEN** un ID ausente
    - **WHEN** se consulta producto por ese ID
    - **THEN** data.producto es null sin errores.
    
    #### Scenario: CA-19 producto inactivo
    
    - **GIVEN** un producto retirado
    - **WHEN** se pide su ID sin sesión
    - **THEN** data.producto es null sin errores.
    
    ### Requirement: Parametrización del catálogo
    
    El sistema SHALL enviar los valores a PostgreSQL separados del texto SQL en ambas consultas.
    
    #### Scenario: CA-20 parámetros del listado
    
    - **GIVEN** un registro de las llamadas a la base
    - **WHEN** se combinan EXPRESO, origen Colombia, texto con apóstrofo, precioMax 6000 y limit 7
    - **THEN** tipo, origen, patrón de búsqueda, máximo y límite viajan como parámetros y el texto SQL solo contiene marcadores para esos valores.
    
    #### Scenario: CA-21 parámetro del detalle
    
    - **GIVEN** un registro de las llamadas a la base
    - **WHEN** se consulta un ID numérico válido
    - **THEN** el ID se vincula como parámetro y la consulta exige que el producto esté activo.
    
    ✓ • 1.94s

## Assistant

La especificación quedó con 21 criterios. Voy a vincularlos con las tareas de prueba en rojo e implementación en verde, y después ejecutaré la validación estricta de OpenSpec.

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/tasks.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/tasks.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/tasks.md'), @'
        # Tasks
        
        Requerir aprobación manual del cambio antes de implementar. Seguir el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Mantener un test por criterio con el prefijo `CA-N:`. Si un test es incorrecto, corregir primero la especificación en un commit propio.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y de las dos decisiones propuestas en design.md. Verificar que el servidor GraphQL responda a una consulta de __typename.
        - [ ] 1.2 Registrar en el PR los resultados iniciales de los tres comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.
        
        ## 2. Listado y filtros
        
        - [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8 y CA-20. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
        - [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Comprobar que pasen los nueve tests de 2.1 y se conserve el listado REST.
        
        ## 3. Límites
        
        - [ ] 3.1 Tests en rojo para CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Aislar los 101 activos, restaurar los datos y comprobar en npm test los fallos de normalización y rango. Conservar los casos que el valor por defecto del esquema ya cubra.
        - [ ] 3.2 Implementar en verde el valor 50 ante omisión o null y el control de 1 a 100 previo al servicio. Verificar los siete criterios de 3.1, incluido el código BAD_USER_INPUT y su mensaje fijo.
        
        ## 4. Detalle y precio compartido
        
        - [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19 y CA-21. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
        - [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Verificar los cinco criterios de 4.1 y el comportamiento REST previo.
        
        ## 5. Verificación final
        
        - [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 21 criterios y la suite funcional en verde.
        - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y comprobar que pase la batería completa.
        - [ ] 5.3 Ejecutar `docker compose exec app npm run check:security`, verificar el ✔ final y documentar en el PR validación, visibilidad pública y errores.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        
        openspec validate catalogo-productos --strict; openspec status --change catalogo-productos; git status -sb -uall
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ if(Test-Path 'openspec/changes/catalogo-productos/tasks.md'){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path (Join-Path $PWD 'openspec/changes/catalogo-productos/tasks.md'))) | Out-Null; [System.IO.File]::WriteAllText((Join-Path $PWD 'openspec/changes/catalogo-productos/tasks.md'), @'
        # Tasks
        
        Requerir aprobación manual del cambio antes de implementar. Seguir el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Mantener un test por criterio con el prefijo `CA-N:`. Si un test es incorrecto, corregir primero la especificación en un commit propio.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y de las dos decisiones propuestas en design.md. Verificar que el servidor GraphQL responda a una consulta de __typename.
        - [ ] 1.2 Registrar en el PR los resultados iniciales de los tres comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.
        
        ## 2. Listado y filtros
        
        - [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8 y CA-20. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
        - [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Comprobar que pasen los nueve tests de 2.1 y se conserve el listado REST.
        
        ## 3. Límites
        
        - [ ] 3.1 Tests en rojo para CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Aislar los 101 activos, restaurar los datos y comprobar en npm test los fallos de normalización y rango. Conservar los casos que el valor por defecto del esquema ya cubra.
        - [ ] 3.2 Implementar en verde el valor 50 ante omisión o null y el control de 1 a 100 previo al servicio. Verificar los siete criterios de 3.1, incluido el código BAD_USER_INPUT y su mensaje fijo.
        
        ## 4. Detalle y precio compartido
        
        - [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19 y CA-21. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
        - [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Verificar los cinco criterios de 4.1 y el comportamiento REST previo.
        
        ## 5. Verificación final
        
        - [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 21 criterios y la suite funcional en verde.
        - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y comprobar que pase la batería completa.
        - [ ] 5.3 Ejecutar `docker compose exec app npm run check:security`, verificar el ✔ final y documentar en el PR validación, visibilidad pública y errores.
        
        '@); (openspec status --change catalogo-productos --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        
        openspec validate catalogo-productos --strict; openspec status --change catalogo-productos; git status -sb -uall
    
    id       status
    --       ------
    proposal done
    specs    done
    design   done
    tasks    done
    
    
    Change 'catalogo-productos' is valid
    - Loading change status...
    Change: catalogo-productos
    Schema: spec-driven
    Change root: C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\catalogo-productos
    Progress: 4/4 artifacts complete
    
    [x] proposal
    [x] specs
    [x] design
    [x] tasks
    
    All planning artifacts complete!
    Next: openspec instructions apply --change "catalogo-productos" --json
    ## feat/catalogo-productos
    ?? openspec/changes/catalogo-productos/.openspec.yaml
    ?? openspec/changes/catalogo-productos/design.md
    ?? openspec/changes/catalogo-productos/proposal.md
    ?? openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md
    ?? openspec/changes/catalogo-productos/tasks.md
    ✓ • 2.84s

## Assistant

## Change `catalogo-productos` creado y validado ✅

**Rama:** `feat/catalogo-productos`  
**Estado:** planificación completa, pendiente de aprobación manual.

### Artefactos generados

| Archivo | Contenido |
|---|---|
| [proposal.md](openspec/changes/catalogo-productos/proposal.md) | Motivación, alcance e impacto. |
| [design.md](openspec/changes/catalogo-productos/design.md) | Diseño técnico y decisiones propuestas para el PR. |
| [spec.md](openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md) | 21 criterios de aceptación en formato GIVEN / WHEN / THEN. |
| [tasks.md](openspec/changes/catalogo-productos/tasks.md) | 11 tareas pendientes siguiendo el flujo SDD → TDD. |

### Decisiones propuestas para revisión

- `limit` entre 1 y 100 inclusive.
- `limit` omitido o `null` utiliza 50.
- Valores fuera de rango devuelven `BAD_USER_INPUT`.
- `producto(id)` devuelve `null` sin errores para productos inexistentes o inactivos.

Ambas decisiones quedaron documentadas en `design.md`, sin modificar `decisiones.md`.

### Validación OpenSpec

```text
openspec validate catalogo-productos --strict

Change 'catalogo-productos' is valid
```

**Progreso: 4/4 artefactos completos.**

### Integridad del proyecto

- ✅ Sin implementación de código.
- ✅ Sin escritura ni modificación de tests.
- ✅ Sin modificaciones al esquema GraphQL.
- ✅ Sin cambios en otras funcionalidades.
- ✅ Sin commits.
- ✅ Todas las tareas permanecen sin marcar.

El único archivo adicional es `.openspec.yaml`, generado automáticamente por OpenSpec.

**El change está listo para tu revisión y aprobación manual.** No avanzaré con la implementación hasta que lo autorices.

## User

Retomá el change catalogo-productos en la rama feat/catalogo-productos.

Revisé los cuatro artefactos. Antes del PR, ajustá lo siguiente:

- CA-22: IDs inválidos devuelven null sin errores y sin consultar la base, preservando la validación existente de obtener(id).
- CA-23: filtro null y campos de filtro nulos equivalen a omitirlos.
- Incorporá ambos criterios en las tareas RED y GREEN correspondientes.
- Agregá npm run typecheck a la verificación final.
- Aclará que la compatibilidad REST es transitoria hasta completar la migración general.

Conservá los criterios existentes y las decisiones propuestas en design.md.

Validá con openspec validate catalogo-productos --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no hagas commits ni marques tasks.md.

## Assistant

Voy a usar `openspec-update-change` para revisar los artefactos actuales y ajustar solo la documentación. Después verificaré que se conserven los 21 criterios y las decisiones propuestas, y ejecutaré la validación estricta.

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md,AGENTS.md,openspec/config.yaml; git status -sb; Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-update-change/SKILL.md
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md,AGENTS.md,openspec/config.yaml; git status -sb; Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-update-change/SKILL.md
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
    ## feat/catalogo-productos
    ?? openspec/changes/catalogo-productos/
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
    ✓ • 105ms

## Assistant

Estoy trabajando sobre `catalogo-productos` en `feat/catalogo-productos`. Para seleccionar otro cambio se usa `openspec-update-change <nombre>`. La skill pide confirmar cada archivo antes de escribirlo, así que te presentaré las revisiones por separado.

## Activity

    $ openspec list --json; openspec status --change catalogo-productos --json; Get-Content -Encoding UTF8 openspec/changes/catalogo-productos/*.md,openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md; rg 'typecheck' package.json; rg -A9 'function obtener' src/services/catalogo.service.ts
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ openspec list --json; openspec status --change catalogo-productos --json; Get-Content -Encoding UTF8 openspec/changes/catalogo-productos/*.md,openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md; rg 'typecheck' package.json; rg -A9 'function obtener' src/services/catalogo.service.ts
    {
      "changes": [
        {
          "name": "catalogo-productos",
          "completedTasks": 0,
          "totalTasks": 11,
          "lastModified": "2026-12-14T16:33:34.893Z",
          "status": "in-progress"
        },
        {
          "name": "sesion",
          "completedTasks": 0,
          "totalTasks": 0,
          "lastModified": "2026-12-14T15:25:36.626Z",
          "status": "no-tasks"
        },
        {
          "name": "servidor-graphql",
          "completedTasks": 1,
          "totalTasks": 30,
          "lastModified": "2026-12-14T15:25:36.624Z",
          "status": "in-progress"
        },
        {
          "name": "autorizacion-rol",
          "completedTasks": 16,
          "totalTasks": 16,
          "lastModified": "2026-12-14T15:25:36.620Z",
          "status": "complete"
        }
      ],
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    {
      "changeName": "catalogo-productos",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "changesDir": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\proposal.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\specs\\**\\*.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\specs\\catalogo-productos\\spec.md"
          ]
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\design.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\design.md"
          ]
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\tasks.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\catalogo-productos\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"catalogo-productos\" --json to inspect implementation progress."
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
          "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4"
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
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    # Design
    
    ## Context
    
    El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` valida el ID y permite inactivos. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.
    
    ## Goals / Non-Goals
    
    Reutilizar el servicio y mantener los resolvers delgados y tipados con Code Generator. Quedan fuera las mutaciones, la consulta de variedades, los pedidos, los cambios de esquema, el frontend y la infraestructura de servidor.
    
    ## Decisions
    
    ### 1. Decisión propuesta para revisión en el PR — límite público
    
    Aceptar enteros de 1 a 100 inclusive. Aplicar 50 tanto por omisión como ante `null` explícito, que GraphQL distingue de la omisión. Validar antes de llamar al servicio. Rechazar 0, negativos y valores superiores a 100 con `extensions.code = BAD_USER_INPUT` y el mensaje fijo «Los datos enviados no son válidos.» (decisiones 9, 30 y 31). Recortar el valor ocultaría errores del cliente.
    
    ### 2. Decisión propuesta para revisión en el PR — visibilidad del detalle
    
    Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    
    ### 3. Filtros y orden
    
    Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Omitir filtros nulos. Combinar con AND, agrupando el OR de texto.
    
    Extender `listar` con precioMax y límite opcionales. Usar fragmentos SQL fijos y parámetros posicionales para todos los valores, incluido LIMIT. Aplicar `COALESCE(gramos, 0) * precio_por_gramo + precio_base <= precioMax` con el máximo como parámetro, incluso si vale cero (decisión 19). Ordenar por tipo, variedad NULLS FIRST e id antes de limitar. Esto evita traer filas de más o descartar coincidencias al recortar en memoria. REST conserva su listado sin límite implícito.
    
    ### 4. Representación común
    
    Reutilizar el precio de `calcularPrecio` del servicio en ambas respuestas. Un adaptador común convierte el tipo al enum, tamano a tamanio, gramos a gramosCafe y los importes a enteros precioBase y precioPorGramo. Conservar id, nombre y descripcion. Formar variedad con nombre y descripción de `NOTAS_ORIGEN` o devolver null si falta variedad (decisiones 20 y 25). Evitar consultas por fila y cálculos duplicados.
    
    ## Risks / Trade-offs
    
    - Divergencia entre SQL y precio mostrado → probar el máximo exacto y un peso menos, con y sin gramos.
    - El catálogo inicial oculta errores de límite → usar más de 100 activos en datos aislados y restaurarlos al terminar.
    - Dependencia de servidor-graphql → verificar la integración antes del ciclo TDD. Una falla de arranque no demuestra un criterio en rojo.
    - Regresión de consumidores compartidos → ejecutar las pruebas REST y de seguridad existentes sin modificarlas.
    
    ## Migration Plan
    
    Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.
    # Proposal
    
    ## Why
    
    Las funcionalidades 2 y 3 requieren consultar el menú público por GraphQL. El esquema ya declara ambas consultas y el servicio REST resuelve parte de los filtros y el cálculo de precios.
    
    ## What Changes
    
    - Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.
    - Aplicar un límite de 1 a 100, con 50 por defecto y `BAD_USER_INPUT` fuera del rango.
    - Consultar por ID y devolver `null` ante productos ausentes o inactivos.
    - Usar `calcularPrecio` en lista y detalle.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `catalogo-productos` cubre el listado y el detalle públicos de productos.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.
    # Tasks
    
    Requerir aprobación manual del cambio antes de implementar. Seguir el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Mantener un test por criterio con el prefijo `CA-N:`. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    
    ## 1. Preparación
    
    - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y de las dos decisiones propuestas en design.md. Verificar que el servidor GraphQL responda a una consulta de __typename.
    - [ ] 1.2 Registrar en el PR los resultados iniciales de los tres comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.
    
    ## 2. Listado y filtros
    
    - [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8 y CA-20. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
    - [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Comprobar que pasen los nueve tests de 2.1 y se conserve el listado REST.
    
    ## 3. Límites
    
    - [ ] 3.1 Tests en rojo para CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Aislar los 101 activos, restaurar los datos y comprobar en npm test los fallos de normalización y rango. Conservar los casos que el valor por defecto del esquema ya cubra.
    - [ ] 3.2 Implementar en verde el valor 50 ante omisión o null y el control de 1 a 100 previo al servicio. Verificar los siete criterios de 3.1, incluido el código BAD_USER_INPUT y su mensaje fijo.
    
    ## 4. Detalle y precio compartido
    
    - [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19 y CA-21. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
    - [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Verificar los cinco criterios de 4.1 y el comportamiento REST previo.
    
    ## 5. Verificación final
    
    - [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 21 criterios y la suite funcional en verde.
    - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y comprobar que pase la batería completa.
    - [ ] 5.3 Ejecutar `docker compose exec app npm run check:security`, verificar el ✔ final y documentar en el PR validación, visibilidad pública y errores.
    # Spec Delta
    
    ## Purpose
    
    Permitir que cualquier visitante consulte el menú activo, encuentre productos por sus características y conozca su precio final.
    
    ## ADDED Requirements
    
    ### Requirement: Listado público de productos
    
    El sistema SHALL listar solo activos sin exigir sesión y permitir cualquier combinación de filtros opcionales.
    
    #### Scenario: CA-1 catálogo sin filtros
    
    - **GIVEN** los 20 productos iniciales y un inactivo
    - **WHEN** un visitante consulta productos sin argumentos
    - **THEN** recibe los 20 activos ordenados por tipo, variedad con nulos primero e ID.
    
    #### Scenario: CA-2 tipo de producto
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se consulta por separado cada tipo EXPRESO, FILTRADO y PASTELERIA
    - **THEN** se reciben respectivamente 9, 9 y 2 productos del tipo solicitado.
    
    #### Scenario: CA-3 origen exacto
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se filtra por origen Colombia
    - **THEN** se reciben solo los 6 cafés de Colombia.
    
    #### Scenario: CA-4 texto en nombre o descripción
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se busca por separado «pOCiLLo» y «CHIPS»
    - **THEN** se reciben los seis pocillos por nombre y solo el muffin por descripción, respectivamente.
    
    #### Scenario: CA-5 precio máximo inclusivo
    
    - **GIVEN** un Espresso Pocillo Brasil de 5020 pesos
    - **WHEN** se consulta con precioMax 5020 y luego 5019
    - **THEN** el espresso aparece solo en la primera lista y ningún resultado supera su máximo.
    
    #### Scenario: CA-6 pastelería sin gramos
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se consulta con precioMax 2500
    - **THEN** solo aparece el muffin con precio 2500.
    
    #### Scenario: CA-7 intersección de filtros
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se combinan EXPRESO, Brasil, texto «café» y precioMax 5020
    - **THEN** solo aparece Espresso Pocillo Brasil.
    
    #### Scenario: CA-8 sin coincidencias
    
    - **GIVEN** el catálogo inicial con precios positivos
    - **WHEN** se indica precioMax 0
    - **THEN** se recibe [] sin errores.
    
    ### Requirement: Límite del listado
    
    El sistema SHALL aplicar el límite después de filtrar y ordenar, usar 50 por defecto y aceptar únicamente enteros de 1 a 100 como valores no nulos.
    
    #### Scenario: CA-9 límite omitido
    
    - **GIVEN** 101 activos
    - **WHEN** se omite limit
    - **THEN** se reciben los primeros 50.
    
    #### Scenario: CA-10 límite nulo
    
    - **GIVEN** 101 activos
    - **WHEN** se envía limit explícitamente null
    - **THEN** se reciben los primeros 50.
    
    #### Scenario: CA-11 mínimo tras filtrar
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se filtra por PASTELERIA con limit 1
    - **THEN** se recibe solo el primer producto de pastelería según el orden del listado.
    
    #### Scenario: CA-12 máximo permitido
    
    - **GIVEN** 101 activos
    - **WHEN** se envía limit 100
    - **THEN** se reciben los primeros 100.
    
    #### Scenario: CA-13 rechazo de limit 0
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit 0
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    #### Scenario: CA-14 rechazo de limit -1
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit -1
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    #### Scenario: CA-15 rechazo de limit 101
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit 101
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    ### Requirement: Detalle público y precio final
    
    El sistema SHALL devolver solo productos activos por ID y usar calcularPrecio en lista y detalle.
    
    #### Scenario: CA-16 detalle de café
    
    - **GIVEN** el ID de Espresso Pocillo Brasil activo
    - **WHEN** un visitante consulta el detalle y la lista
    - **THEN** ambos devuelven el mismo ID, nombre y descripción, EXPRESO, Pocillo, 18 gramos, base 2500, 140 por gramo, precio 5020 y variedad Brasil con la descripción de NOTAS_ORIGEN.
    
    #### Scenario: CA-17 detalle de pastelería
    
    - **GIVEN** el ID del muffin activo
    - **WHEN** se pide producto por ese ID sin sesión
    - **THEN** precio es 2500 y variedad, tamanio y gramosCafe son null.
    
    #### Scenario: CA-18 ID inexistente
    
    - **GIVEN** un ID ausente
    - **WHEN** se consulta producto por ese ID
    - **THEN** data.producto es null sin errores.
    
    #### Scenario: CA-19 producto inactivo
    
    - **GIVEN** un producto retirado
    - **WHEN** se pide su ID sin sesión
    - **THEN** data.producto es null sin errores.
    
    ### Requirement: Parametrización del catálogo
    
    El sistema SHALL enviar los valores a PostgreSQL separados del texto SQL en ambas consultas.
    
    #### Scenario: CA-20 parámetros del listado
    
    - **GIVEN** un registro de las llamadas a la base
    - **WHEN** se combinan EXPRESO, origen Colombia, texto con apóstrofo, precioMax 6000 y limit 7
    - **THEN** tipo, origen, patrón de búsqueda, máximo y límite viajan como parámetros y el texto SQL solo contiene marcadores para esos valores.
    
    #### Scenario: CA-21 parámetro del detalle
    
    - **GIVEN** un registro de las llamadas a la base
    - **WHEN** se consulta un ID numérico válido
    - **THEN** el ID se vincula como parámetro y la consulta exige que el producto esté activo.
        "typecheck": "tsc --noEmit",
    export async function obtener(id: Id): Promise<ProductoConPrecio | null> {
      const idNumero = Number(id);
    
      if (!Number.isSafeInteger(idNumero) || idNumero <= 0) {
        return null;
      }
    
      const { rows } = await db.query<Producto>(
        'SELECT * FROM productos WHERE id = $1',
        [idNumero]
    ✓ • 1.84s

## Assistant

¿Aprobás en spec.md agregar CA-22 al detalle (ID admitido por GraphQL que al convertirlo no sea entero seguro positivo → null sin errores ni SQL) y CA-23 al listado (filtro null o campos null → mismos resultados y orden que al omitirlos, conservando los demás filtros)?
- Aprobar spec.md
- Dejar spec.md sin cambios

¿Aprobás en tasks.md sumar CA-23 a 2.1/2.2 y CA-22 a 4.1/4.2 en rojo y verde, actualizar los recuentos a 23 criterios y cuatro comandos, y agregar 5.4 con docker compose exec app npm run typecheck?
- Aprobar tasks.md
- Dejar tasks.md sin cambios

¿Aprobás en design.md aclarar la validación previa al SQL, la equivalencia de filtros nulos y la compatibilidad REST transitoria hasta completar la migración general, conservando intactas las dos decisiones propuestas?
- Aprobar design.md
- Dejar design.md sin cambios

¿Aprobás en proposal.md resumir los dos casos nuevos y precisar que la compatibilidad REST se mantiene solo hasta completar la migración general?
- Aprobar proposal.md
- Dejar proposal.md sin cambios

## Assistant

Verifiqué que `obtener(id)` ya descarta los valores que no se convierten en enteros seguros positivos antes de consultar la base. También confirmé que `npm run typecheck` ejecuta `tsc --noEmit`. Las revisiones siguen pendientes de aprobación, sin escrituras en el proyecto.

## Assistant

Preparé los ajustes para los cuatro artefactos de `catalogo-productos`.

| Archivo | Revisión propuesta |
|---|---|
| `spec.md` | Incorporar CA-22 y CA-23, conservando los 21 criterios existentes. |
| `tasks.md` | Incorporar ambos criterios en RED y GREEN, actualizar los recuentos y agregar `npm run typecheck`. |
| `design.md` | Precisar la validación de IDs, los filtros nulos y la compatibilidad REST transitoria, conservando ambas decisiones propuestas. |
| `proposal.md` | Reflejar los nuevos criterios y el carácter transitorio de REST. |

**Quedan pendientes las cuatro aprobaciones manuales solicitadas**, conforme al procedimiento de `openspec-update-change`.

Todavía no modifiqué archivos ni ejecuté la validación estricta de las revisiones. No implementé código, escribí tests, marqué tareas ni realicé commits.

## User

Apruebo los cuatro ajustes propuestos.

Aplicá los cambios y validá con openspec validate catalogo-productos --strict.

Mostrame el resumen de las modificaciones y el resultado de la validación.

No implementes código, no escribas tests, no marques tasks.md ni hagas commits.

## Assistant

Voy a aplicar los cuatro ajustes aprobados con `openspec-update-change`, comparar los artefactos con sus versiones anteriores y ejecutar la validación estricta.

## Activity

    $ $ErrorActionPreference='Stop'
        if((git branch --show-current) -ne 'feat/catalogo-productos'){throw 'Rama distinta'}
        $utf8=New-Object System.Text.UTF8Encoding($false)
        $pproposal= (Resolve-Path 'openspec/changes/catalogo-productos/proposal.md').Path
        $oldproposal=[IO.File]::ReadAllText($pproposal)
        
        $pdesign= (Resolve-Path 'openspec/changes/catalogo-productos/design.md').Path
        $olddesign=[IO.File]::ReadAllText($pdesign)
        
        $pspecs= (Resolve-Path 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md').Path
        $oldspecs=[IO.File]::ReadAllText($pspecs)
        
        $ptasks= (Resolve-Path 'openspec/changes/catalogo-productos/tasks.md').Path
        $oldtasks=[IO.File]::ReadAllText($ptasks)
        
        if($oldproposal.Replace("`r","").TrimEnd().Length -ne 918){throw 'proposal cambió'}
        $new=$oldproposal.Replace("`r","").Replace('- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.','- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas. Tratar el filtro nulo y los campos nulos como omitidos.').Replace('- Consultar por ID y devolver `null` ante productos ausentes o inactivos.','- Consultar por ID y devolver `null` ante productos ausentes o inactivos. Para IDs inválidos, devolver `null` sin errores ni acceso a la base.').Replace('La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.','La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Se preservan el esquema GraphQL, el frontend y las dependencias actuales.').TrimEnd()
        
        if($new.Replace("`r","").Length -ne 1115){throw 'Revisar proposal'}
        $new+=$oldproposal.Substring($oldproposal.TrimEnd().Length)
        [IO.File]::WriteAllText($pproposal,$new,$utf8)
        if([IO.File]::ReadAllText($pproposal) -cne $new){throw 'proposal'}
        Write-Output 'proposal verificado'
        if($olddesign.Replace("`r","").TrimEnd().Length -ne 3491){throw 'design cambió'}
        $new=$olddesign.Replace("`r","").Replace('El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` valida el ID y permite inactivos. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.','El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` permite inactivos. Conservar su validación previa al acceso a la base (CA-22). Si `Number(id)` no es un entero seguro positivo, devolver `null` sin errores ni consultas. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.').Replace('Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Omitir filtros nulos. Combinar con AND, agrupando el OR de texto.','Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Tratar `filtro: null` y cada campo nulo como omitidos, conservando los demás filtros (CA-23). Combinar con AND, agrupando el OR de texto.').Replace('Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.','La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.').TrimEnd()
        
        if($new.Replace("`r","").Length -ne 3789){throw 'Revisar design'}
        $new+=$olddesign.Substring($olddesign.TrimEnd().Length)
        [IO.File]::WriteAllText($pdesign,$new,$utf8)
        if([IO.File]::ReadAllText($pdesign) -cne $new){throw 'design'}
        Write-Output 'design verificado'
        if($oldspecs.Replace("`r","").TrimEnd().Length -ne 5123){throw 'specs cambió'}
        $new=$oldspecs.Replace("`r","").Replace('### Requirement: Límite',(@'
        #### Scenario: CA-23 filtro y campos nulos
        
        - **GIVEN** el catálogo inicial y un mismo límite
        - **WHEN** se compara `filtro: null` con omitir el filtro y se repite la comparación entre campos nulos y omitidos, tanto con todos los campos nulos como con `tipo: EXPRESO` y los demás nulos
        - **THEN** cada par devuelve los mismos productos en el mismo orden sin errores y se siguen aplicando los campos no nulos.
        
        ### Requirement: Límite
        '@).Replace("`r","")).Replace('### Requirement: Parametrización',(@'
        #### Scenario: CA-22 ID inválido sin acceso a la base
        
        - **GIVEN** un registro de las llamadas a la base y un ID admitido por GraphQL que al convertirlo a número no es un entero seguro positivo, por ejemplo `"abc"`, `"0"`, `"-1"`, `"1.5"` o `"9007199254740992"`
        - **WHEN** se consulta `producto(id)` con ese valor
        - **THEN** `data.producto` es `null` sin errores y `obtener(id)` no ejecuta ninguna consulta a la base.
        
        ### Requirement: Parametrización
        '@).Replace("`r","")).TrimEnd()
        
        if($new.Replace("`r","").Length -ne 5952){throw 'Revisar specs'}
        $new+=$oldspecs.Substring($oldspecs.TrimEnd().Length)
        [IO.File]::WriteAllText($pspecs,$new,$utf8)
        if([IO.File]::ReadAllText($pspecs) -cne $new){throw 'specs'}
        Write-Output 'specs verificado'
        if($oldtasks.Replace("`r","").TrimEnd().Length -ne 2619){throw 'tasks cambió'}
        $new=$oldtasks.Replace("`r","").Replace('- [ ] 1.2 Registrar en el PR los resultados iniciales de los tres comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.','- [ ] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.').Replace('- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8 y CA-20. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.','- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.').Replace('- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Comprobar que pasen los nueve tests de 2.1 y se conserve el listado REST.','- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.').Replace('- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19 y CA-21. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.','- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.').Replace('- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Verificar los cinco criterios de 4.1 y el comportamiento REST previo.','- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Para CA-22, preservar la validación de obtener antes de consultar la base. Verificar los seis criterios de 4.1 y el comportamiento REST previo.').Replace('- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 21 criterios y la suite funcional en verde.','- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.').TrimEnd()+"`n"+'- [ ] 5.4 Ejecutar `docker compose exec app npm run typecheck` y verificar que TypeScript termine sin errores.'.TrimEnd()
        
        if($new.Replace("`r","").Length -ne 3115){throw 'Revisar tasks'}
        $new+=$oldtasks.Substring($oldtasks.TrimEnd().Length)
        [IO.File]::WriteAllText($ptasks,$new,$utf8)
        if([IO.File]::ReadAllText($ptasks) -cne $new){throw 'tasks'}
        Write-Output 'tasks verificado'
        openspec validate catalogo-productos --strict
        Write-Output "exit=$LASTEXITCODE"
        git status -sb -uall
        rg -c '^#### Scenario: CA-' $pspecs
        rg -c '^- \[ \]' $ptasks
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $ErrorActionPreference='Stop'
        if((git branch --show-current) -ne 'feat/catalogo-productos'){throw 'Rama distinta'}
        $utf8=New-Object System.Text.UTF8Encoding($false)
        $pproposal= (Resolve-Path 'openspec/changes/catalogo-productos/proposal.md').Path
        $oldproposal=[IO.File]::ReadAllText($pproposal)
        
        $pdesign= (Resolve-Path 'openspec/changes/catalogo-productos/design.md').Path
        $olddesign=[IO.File]::ReadAllText($pdesign)
        
        $pspecs= (Resolve-Path 'openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md').Path
        $oldspecs=[IO.File]::ReadAllText($pspecs)
        
        $ptasks= (Resolve-Path 'openspec/changes/catalogo-productos/tasks.md').Path
        $oldtasks=[IO.File]::ReadAllText($ptasks)
        
        if($oldproposal.Replace("`r","").TrimEnd().Length -ne 918){throw 'proposal cambió'}
        $new=$oldproposal.Replace("`r","").Replace('- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.','- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas. Tratar el filtro nulo y los campos nulos como omitidos.').Replace('- Consultar por ID y devolver `null` ante productos ausentes o inactivos.','- Consultar por ID y devolver `null` ante productos ausentes o inactivos. Para IDs inválidos, devolver `null` sin errores ni acceso a la base.').Replace('La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.','La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Se preservan el esquema GraphQL, el frontend y las dependencias actuales.').TrimEnd()
        
        if($new.Replace("`r","").Length -ne 1115){throw 'Revisar proposal'}
        $new+=$oldproposal.Substring($oldproposal.TrimEnd().Length)
        [IO.File]::WriteAllText($pproposal,$new,$utf8)
        if([IO.File]::ReadAllText($pproposal) -cne $new){throw 'proposal'}
        Write-Output 'proposal verificado'
        if($olddesign.Replace("`r","").TrimEnd().Length -ne 3491){throw 'design cambió'}
        $new=$olddesign.Replace("`r","").Replace('El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` valida el ID y permite inactivos. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.','El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` permite inactivos. Conservar su validación previa al acceso a la base (CA-22). Si `Number(id)` no es un entero seguro positivo, devolver `null` sin errores ni consultas. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.').Replace('Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Omitir filtros nulos. Combinar con AND, agrupando el OR de texto.','Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Tratar `filtro: null` y cada campo nulo como omitidos, conservando los demás filtros (CA-23). Combinar con AND, agrupando el OR de texto.').Replace('Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.','La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.').TrimEnd()
        
        if($new.Replace("`r","").Length -ne 3789){throw 'Revisar design'}
        $new+=$olddesign.Substring($olddesign.TrimEnd().Length)
        [IO.File]::WriteAllText($pdesign,$new,$utf8)
        if([IO.File]::ReadAllText($pdesign) -cne $new){throw 'design'}
        Write-Output 'design verificado'
        if($oldspecs.Replace("`r","").TrimEnd().Length -ne 5123){throw 'specs cambió'}
        $new=$oldspecs.Replace("`r","").Replace('### Requirement: Límite',(@'
        #### Scenario: CA-23 filtro y campos nulos
        
        - **GIVEN** el catálogo inicial y un mismo límite
        - **WHEN** se compara `filtro: null` con omitir el filtro y se repite la comparación entre campos nulos y omitidos, tanto con todos los campos nulos como con `tipo: EXPRESO` y los demás nulos
        - **THEN** cada par devuelve los mismos productos en el mismo orden sin errores y se siguen aplicando los campos no nulos.
        
        ### Requirement: Límite
        '@).Replace("`r","")).Replace('### Requirement: Parametrización',(@'
        #### Scenario: CA-22 ID inválido sin acceso a la base
        
        - **GIVEN** un registro de las llamadas a la base y un ID admitido por GraphQL que al convertirlo a número no es un entero seguro positivo, por ejemplo `"abc"`, `"0"`, `"-1"`, `"1.5"` o `"9007199254740992"`
        - **WHEN** se consulta `producto(id)` con ese valor
        - **THEN** `data.producto` es `null` sin errores y `obtener(id)` no ejecuta ninguna consulta a la base.
        
        ### Requirement: Parametrización
        '@).Replace("`r","")).TrimEnd()
        
        if($new.Replace("`r","").Length -ne 5952){throw 'Revisar specs'}
        $new+=$oldspecs.Substring($oldspecs.TrimEnd().Length)
        [IO.File]::WriteAllText($pspecs,$new,$utf8)
        if([IO.File]::ReadAllText($pspecs) -cne $new){throw 'specs'}
        Write-Output 'specs verificado'
        if($oldtasks.Replace("`r","").TrimEnd().Length -ne 2619){throw 'tasks cambió'}
        $new=$oldtasks.Replace("`r","").Replace('- [ ] 1.2 Registrar en el PR los resultados iniciales de los tres comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.','- [ ] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.').Replace('- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8 y CA-20. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.','- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.').Replace('- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Comprobar que pasen los nueve tests de 2.1 y se conserve el listado REST.','- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.').Replace('- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19 y CA-21. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.','- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.').Replace('- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Verificar los cinco criterios de 4.1 y el comportamiento REST previo.','- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Para CA-22, preservar la validación de obtener antes de consultar la base. Verificar los seis criterios de 4.1 y el comportamiento REST previo.').Replace('- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 21 criterios y la suite funcional en verde.','- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.').TrimEnd()+"`n"+'- [ ] 5.4 Ejecutar `docker compose exec app npm run typecheck` y verificar que TypeScript termine sin errores.'.TrimEnd()
        
        if($new.Replace("`r","").Length -ne 3115){throw 'Revisar tasks'}
        $new+=$oldtasks.Substring($oldtasks.TrimEnd().Length)
        [IO.File]::WriteAllText($ptasks,$new,$utf8)
        if([IO.File]::ReadAllText($ptasks) -cne $new){throw 'tasks'}
        Write-Output 'tasks verificado'
        openspec validate catalogo-productos --strict
        Write-Output "exit=$LASTEXITCODE"
        git status -sb -uall
        rg -c '^#### Scenario: CA-' $pspecs
        rg -c '^- \[ \]' $ptasks
    proposal verificado
    design verificado
    specs verificado
    tasks verificado
    Change 'catalogo-productos' is valid
    exit=0
    ## feat/catalogo-productos
    ?? openspec/changes/catalogo-productos/.openspec.yaml
    ?? openspec/changes/catalogo-productos/design.md
    ?? openspec/changes/catalogo-productos/proposal.md
    ?? openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md
    ?? openspec/changes/catalogo-productos/tasks.md
    23
    12
    ✓ • 1.16s

## Activity

    $ Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/*.md,openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Raw -Encoding UTF8 openspec/changes/catalogo-productos/*.md,openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md
    # Design
    
    ## Context
    
    El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` permite inactivos. Conservar su validación previa al acceso a la base (CA-22). Si `Number(id)` no es un entero seguro positivo, devolver `null` sin errores ni consultas. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.
    
    ## Goals / Non-Goals
    
    Reutilizar el servicio y mantener los resolvers delgados y tipados con Code Generator. Quedan fuera las mutaciones, la consulta de variedades, los pedidos, los cambios de esquema, el frontend y la infraestructura de servidor.
    
    ## Decisions
    
    ### 1. Decisión propuesta para revisión en el PR — límite público
    
    Aceptar enteros de 1 a 100 inclusive. Aplicar 50 tanto por omisión como ante `null` explícito, que GraphQL distingue de la omisión. Validar antes de llamar al servicio. Rechazar 0, negativos y valores superiores a 100 con `extensions.code = BAD_USER_INPUT` y el mensaje fijo «Los datos enviados no son válidos.» (decisiones 9, 30 y 31). Recortar el valor ocultaría errores del cliente.
    
    ### 2. Decisión propuesta para revisión en el PR — visibilidad del detalle
    
    Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    
    ### 3. Filtros y orden
    
    Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Tratar `filtro: null` y cada campo nulo como omitidos, conservando los demás filtros (CA-23). Combinar con AND, agrupando el OR de texto.
    
    Extender `listar` con precioMax y límite opcionales. Usar fragmentos SQL fijos y parámetros posicionales para todos los valores, incluido LIMIT. Aplicar `COALESCE(gramos, 0) * precio_por_gramo + precio_base <= precioMax` con el máximo como parámetro, incluso si vale cero (decisión 19). Ordenar por tipo, variedad NULLS FIRST e id antes de limitar. Esto evita traer filas de más o descartar coincidencias al recortar en memoria. REST conserva su listado sin límite implícito.
    
    ### 4. Representación común
    
    Reutilizar el precio de `calcularPrecio` del servicio en ambas respuestas. Un adaptador común convierte el tipo al enum, tamano a tamanio, gramos a gramosCafe y los importes a enteros precioBase y precioPorGramo. Conservar id, nombre y descripcion. Formar variedad con nombre y descripción de `NOTAS_ORIGEN` o devolver null si falta variedad (decisiones 20 y 25). Evitar consultas por fila y cálculos duplicados.
    
    ## Risks / Trade-offs
    
    - Divergencia entre SQL y precio mostrado → probar el máximo exacto y un peso menos, con y sin gramos.
    - El catálogo inicial oculta errores de límite → usar más de 100 activos en datos aislados y restaurarlos al terminar.
    - Dependencia de servidor-graphql → verificar la integración antes del ciclo TDD. Una falla de arranque no demuestra un criterio en rojo.
    - Regresión de consumidores compartidos → ejecutar las pruebas REST y de seguridad existentes sin modificarlas.
    
    ## Migration Plan
    
    La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.
    
    # Proposal
    
    ## Why
    
    Las funcionalidades 2 y 3 requieren consultar el menú público por GraphQL. El esquema ya declara ambas consultas y el servicio REST resuelve parte de los filtros y el cálculo de precios.
    
    ## What Changes
    
    - Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas. Tratar el filtro nulo y los campos nulos como omitidos.
    - Aplicar un límite de 1 a 100, con 50 por defecto y `BAD_USER_INPUT` fuera del rango.
    - Consultar por ID y devolver `null` ante productos ausentes o inactivos. Para IDs inválidos, devolver `null` sin errores ni acceso a la base.
    - Usar `calcularPrecio` en lista y detalle.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `catalogo-productos` cubre el listado y el detalle públicos de productos.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Se preservan el esquema GraphQL, el frontend y las dependencias actuales.
    
    # Tasks
    
    Requerir aprobación manual del cambio antes de implementar. Seguir el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Mantener un test por criterio con el prefijo `CA-N:`. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    
    ## 1. Preparación
    
    - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y de las dos decisiones propuestas en design.md. Verificar que el servidor GraphQL responda a una consulta de __typename.
    - [ ] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.
    
    ## 2. Listado y filtros
    
    - [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
    - [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.
    
    ## 3. Límites
    
    - [ ] 3.1 Tests en rojo para CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Aislar los 101 activos, restaurar los datos y comprobar en npm test los fallos de normalización y rango. Conservar los casos que el valor por defecto del esquema ya cubra.
    - [ ] 3.2 Implementar en verde el valor 50 ante omisión o null y el control de 1 a 100 previo al servicio. Verificar los siete criterios de 3.1, incluido el código BAD_USER_INPUT y su mensaje fijo.
    
    ## 4. Detalle y precio compartido
    
    - [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
    - [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Para CA-22, preservar la validación de obtener antes de consultar la base. Verificar los seis criterios de 4.1 y el comportamiento REST previo.
    
    ## 5. Verificación final
    
    - [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.
    - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y comprobar que pase la batería completa.
    - [ ] 5.3 Ejecutar `docker compose exec app npm run check:security`, verificar el ✔ final y documentar en el PR validación, visibilidad pública y errores.
    - [ ] 5.4 Ejecutar `docker compose exec app npm run typecheck` y verificar que TypeScript termine sin errores.
    
    # Spec Delta
    
    ## Purpose
    
    Permitir que cualquier visitante consulte el menú activo, encuentre productos por sus características y conozca su precio final.
    
    ## ADDED Requirements
    
    ### Requirement: Listado público de productos
    
    El sistema SHALL listar solo activos sin exigir sesión y permitir cualquier combinación de filtros opcionales.
    
    #### Scenario: CA-1 catálogo sin filtros
    
    - **GIVEN** los 20 productos iniciales y un inactivo
    - **WHEN** un visitante consulta productos sin argumentos
    - **THEN** recibe los 20 activos ordenados por tipo, variedad con nulos primero e ID.
    
    #### Scenario: CA-2 tipo de producto
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se consulta por separado cada tipo EXPRESO, FILTRADO y PASTELERIA
    - **THEN** se reciben respectivamente 9, 9 y 2 productos del tipo solicitado.
    
    #### Scenario: CA-3 origen exacto
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se filtra por origen Colombia
    - **THEN** se reciben solo los 6 cafés de Colombia.
    
    #### Scenario: CA-4 texto en nombre o descripción
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se busca por separado «pOCiLLo» y «CHIPS»
    - **THEN** se reciben los seis pocillos por nombre y solo el muffin por descripción, respectivamente.
    
    #### Scenario: CA-5 precio máximo inclusivo
    
    - **GIVEN** un Espresso Pocillo Brasil de 5020 pesos
    - **WHEN** se consulta con precioMax 5020 y luego 5019
    - **THEN** el espresso aparece solo en la primera lista y ningún resultado supera su máximo.
    
    #### Scenario: CA-6 pastelería sin gramos
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se consulta con precioMax 2500
    - **THEN** solo aparece el muffin con precio 2500.
    
    #### Scenario: CA-7 intersección de filtros
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se combinan EXPRESO, Brasil, texto «café» y precioMax 5020
    - **THEN** solo aparece Espresso Pocillo Brasil.
    
    #### Scenario: CA-8 sin coincidencias
    
    - **GIVEN** el catálogo inicial con precios positivos
    - **WHEN** se indica precioMax 0
    - **THEN** se recibe [] sin errores.
    
    #### Scenario: CA-23 filtro y campos nulos
    
    - **GIVEN** el catálogo inicial y un mismo límite
    - **WHEN** se compara `filtro: null` con omitir el filtro y se repite la comparación entre campos nulos y omitidos, tanto con todos los campos nulos como con `tipo: EXPRESO` y los demás nulos
    - **THEN** cada par devuelve los mismos productos en el mismo orden sin errores y se siguen aplicando los campos no nulos.
    
    ### Requirement: Límite del listado
    
    El sistema SHALL aplicar el límite después de filtrar y ordenar, usar 50 por defecto y aceptar únicamente enteros de 1 a 100 como valores no nulos.
    
    #### Scenario: CA-9 límite omitido
    
    - **GIVEN** 101 activos
    - **WHEN** se omite limit
    - **THEN** se reciben los primeros 50.
    
    #### Scenario: CA-10 límite nulo
    
    - **GIVEN** 101 activos
    - **WHEN** se envía limit explícitamente null
    - **THEN** se reciben los primeros 50.
    
    #### Scenario: CA-11 mínimo tras filtrar
    
    - **GIVEN** el catálogo inicial
    - **WHEN** se filtra por PASTELERIA con limit 1
    - **THEN** se recibe solo el primer producto de pastelería según el orden del listado.
    
    #### Scenario: CA-12 máximo permitido
    
    - **GIVEN** 101 activos
    - **WHEN** se envía limit 100
    - **THEN** se reciben los primeros 100.
    
    #### Scenario: CA-13 rechazo de limit 0
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit 0
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    #### Scenario: CA-14 rechazo de limit -1
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit -1
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    #### Scenario: CA-15 rechazo de limit 101
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** se envía limit 101
    - **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».
    
    ### Requirement: Detalle público y precio final
    
    El sistema SHALL devolver solo productos activos por ID y usar calcularPrecio en lista y detalle.
    
    #### Scenario: CA-16 detalle de café
    
    - **GIVEN** el ID de Espresso Pocillo Brasil activo
    - **WHEN** un visitante consulta el detalle y la lista
    - **THEN** ambos devuelven el mismo ID, nombre y descripción, EXPRESO, Pocillo, 18 gramos, base 2500, 140 por gramo, precio 5020 y variedad Brasil con la descripción de NOTAS_ORIGEN.
    
    #### Scenario: CA-17 detalle de pastelería
    
    - **GIVEN** el ID del muffin activo
    - **WHEN** se pide producto por ese ID sin sesión
    - **THEN** precio es 2500 y variedad, tamanio y gramosCafe son null.
    
    #### Scenario: CA-18 ID inexistente
    
    - **GIVEN** un ID ausente
    - **WHEN** se consulta producto por ese ID
    - **THEN** data.producto es null sin errores.
    
    #### Scenario: CA-19 producto inactivo
    
    - **GIVEN** un producto retirado
    - **WHEN** se pide su ID sin sesión
    - **THEN** data.producto es null sin errores.
    
    #### Scenario: CA-22 ID inválido sin acceso a la base
    
    - **GIVEN** un registro de las llamadas a la base y un ID admitido por GraphQL que al convertirlo a número no es un entero seguro positivo, por ejemplo `"abc"`, `"0"`, `"-1"`, `"1.5"` o `"9007199254740992"`
    - **WHEN** se consulta `producto(id)` con ese valor
    - **THEN** `data.producto` es `null` sin errores y `obtener(id)` no ejecuta ninguna consulta a la base.
    
    ### Requirement: Parametrización del catálogo
    
    El sistema SHALL enviar los valores a PostgreSQL separados del texto SQL en ambas consultas.
    
    #### Scenario: CA-20 parámetros del listado
    
    - **GIVEN** un registro de las llamadas a la base
    - **WHEN** se combinan EXPRESO, origen Colombia, texto con apóstrofo, precioMax 6000 y limit 7
    - **THEN** tipo, origen, patrón de búsqueda, máximo y límite viajan como parámetros y el texto SQL solo contiene marcadores para esos valores.
    
    #### Scenario: CA-21 parámetro del detalle
    
    - **GIVEN** un registro de las llamadas a la base
    - **WHEN** se consulta un ID numérico válido
    - **THEN** el ID se vincula como parámetro y la consulta exige que el producto esté activo.
    
    ✓ • 53ms

## Assistant

## Change `catalogo-productos` actualizado ✅

Se aplicaron los cuatro ajustes aprobados en la rama `feat/catalogo-productos`.

### Resumen de modificaciones

| Archivo | Cambios realizados |
|---|---|
| [proposal.md](openspec/changes/catalogo-productos/proposal.md) | Incorporación de los nuevos comportamientos y aclaración de la compatibilidad REST transitoria. |
| [design.md](openspec/changes/catalogo-productos/design.md) | Validación de IDs antes de consultar la base, tratamiento de filtros nulos y compatibilidad REST hasta completar la migración. |
| [spec.md](openspec/changes/catalogo-productos/specs/catalogo-productos/spec.md) | Incorporación de CA-22 y CA-23, conservando los 21 criterios anteriores. |
| [tasks.md](openspec/changes/catalogo-productos/tasks.md) | Incorporación de ambos criterios en RED y GREEN, actualización de recuentos y nueva tarea 5.4 para `npm run typecheck`. |

### Nuevos criterios de aceptación

- **CA-22:** IDs inválidos devuelven `null` sin errores y sin consultar la base de datos.
- **CA-23:** `filtro: null` y campos de filtro nulos equivalen a omitirlos, conservando los demás filtros.

### Resultado de la validación

```console
$ openspec validate catalogo-productos --strict
Change 'catalogo-productos' is valid
```

**Validación exitosa. Código de salida 0.**

| Estado | Resultado |
|---|---|
| Artefactos actualizados | 4/4 |
| Criterios de aceptación | 23 |
| Tareas completadas | 0/12 |
| Decisiones propuestas originales | Conservadas |
| Validación estricta | ✅ Aprobada |

No se implementó código, escribieron tests, modificó el esquema, marcaron tareas ni realizaron commits.

**El change está listo para el PR de especificación.**

## User

Retomamos el change catalogo-productos en la rama feat/catalogo-productos-impl (TP final Cafetería Origen, GraphQL).

Estado: el PR de especificación ya fue mergeado a dev.

Leé AGENTS.md, decisiones.md y openspec/changes/catalogo-productos/tasks.md antes de hacer nada.

Realizá únicamente las verificaciones de las tareas 1.1 y 1.2:

- Verificar que el servidor GraphQL responda a una consulta de __typename.
- Ejecutar los cuatro comandos de verificación de la sección 5.
- Comprobar que la infraestructura necesaria para implementar el catálogo esté disponible.

Mostrame los resultados y cualquier dependencia o impedimento detectado.

Seguí el flujo SDD→TDD de AGENTS.md. Aprobación manual para cada cambio. No implementes código, no escribas tests, no instales dependencias, no hagas commits ni marques tasks.md.

## Assistant

Voy a leer primero los tres archivos indicados. Después comprobaré la rama, el servidor GraphQL y la infraestructura, y ejecutaré los cuatro comandos de la sección 5 sin modificar el proyecto.

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/changes/catalogo-productos/tasks.md
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/changes/catalogo-productos/tasks.md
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
    # Tasks
    
    Requerir aprobación manual del cambio antes de implementar. Seguir el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Mantener un test por criterio con el prefijo `CA-N:`. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    
    ## 1. Preparación
    
    - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y de las dos decisiones propuestas en design.md. Verificar que el servidor GraphQL responda a una consulta de __typename.
    - [ ] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.
    
    ## 2. Listado y filtros
    
    - [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
    - [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.
    
    ## 3. Límites
    
    - [ ] 3.1 Tests en rojo para CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Aislar los 101 activos, restaurar los datos y comprobar en npm test los fallos de normalización y rango. Conservar los casos que el valor por defecto del esquema ya cubra.
    - [ ] 3.2 Implementar en verde el valor 50 ante omisión o null y el control de 1 a 100 previo al servicio. Verificar los siete criterios de 3.1, incluido el código BAD_USER_INPUT y su mensaje fijo.
    
    ## 4. Detalle y precio compartido
    
    - [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
    - [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Para CA-22, preservar la validación de obtener antes de consultar la base. Verificar los seis criterios de 4.1 y el comportamiento REST previo.
    
    ## 5. Verificación final
    
    - [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.
    - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y comprobar que pase la batería completa.
    - [ ] 5.3 Ejecutar `docker compose exec app npm run check:security`, verificar el ✔ final y documentar en el PR validación, visibilidad pública y errores.
    - [ ] 5.4 Ejecutar `docker compose exec app npm run typecheck` y verificar que TypeScript termine sin errores.
    ✓ • 76ms

## Activity

    $ git status -sb; git log -4 --oneline; git log -2 --oneline -- openspec/changes/catalogo-productos; docker compose ps -a; Get-Content package.json; Get-ChildItem src/graphql -Recurse -File | Select-Object Name,Length; rg -n 'graphql|PORT' src/app.ts src/server.ts; Get-Command gh -ErrorAction SilentlyContinue | Select-Object Name
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ git status -sb; git log -4 --oneline; git log -2 --oneline -- openspec/changes/catalogo-productos; docker compose ps -a; Get-Content package.json; Get-ChildItem src/graphql -Recurse -File | Select-Object Name,Length; rg -n 'graphql|PORT' src/app.ts src/server.ts; Get-Command gh -ErrorAction SilentlyContinue | Select-Object Name
    ## feat/catalogo-productos-impl
    2851d15 Merge pull request #27 from AndresAguay0/feat/catalogo-productos
    b11a10a spec: catalogo-productos
    5c79a2c Merge pull request #26 from AndresAguay0/feat/servidor-graphql
    db090d1 Merge branch 'dev' into feat/servidor-graphql
    b11a10a spec: catalogo-productos
    NAME         IMAGE                      COMMAND                  SERVICE   CREATED             STATUS                       PORTS
    origen_app   cafeteria-origen-tp4-app   "docker-entrypoint.s…"   app       51 minutes ago      Up 51 minutes (healthy)      0.0.0.0:8080->3000/tcp, [::]:8080->3000/tcp
    origen_db    postgres:16-alpine         "docker-entrypoint.s…"   db        About an hour ago   Up About an hour (healthy)   5432/tcp
    {
      "name": "cafeteria-origen",
      "version": "1.0.0",
      "private": true,
      "description": "CafeterÃ­a Origen â€” sitio web + API para el prÃ¡ctico de Ciberseguridad (OWASP Top 10) - ProgramaciÃ³n IV",
      "main": "src/server.ts",
      "scripts": {
        "start": "node --import tsx src/server.ts",
        "dev": "node --import tsx --watch src/server.ts",
        "typecheck": "tsc --noEmit",
        "test": "node --import tsx --test --test-concurrency=1 tests/productos.test.ts tests/pedidos.test.ts tests/auth.test.ts tests/reportes.test.ts tests/autorizacion.test.ts",
        "test:seguridad": "node --import tsx --test --test-concurrency=1 tests/seguridad.test.ts tests/seguridad-login.test.ts tests/seguridad-fuerza-bruta.test.ts",
        "test:todo": "node --import tsx --test --test-concurrency=1 \"tests/*.test.ts\"",
        "check:security": "node --import tsx scripts/check-security.ts"
      },
      "engines": {
        "node": ">=20"
      },
      "dependencies": {
        "@apollo/server": "4.13.0",
        "bcryptjs": "^2.4.3",
        "express": "^4.19.2",
        "express-rate-limit": "^7.4.0",
        "graphql": "^16.15.0",
        "helmet": "^7.1.0",
        "pg": "^8.12.0",
        "tsx": "^4.19.2"
      },
      "devDependencies": {
        "@types/bcryptjs": "^2.4.6",
        "@types/express": "^4.17.21",
        "@types/node": "^22.10.0",
        "@types/pg": "^8.11.10",
        "@types/supertest": "^6.0.2",
        "supertest": "^7.0.0",
        "typescript": "^5.7.2"
      }
    }
    
    src/server.ts:15:    // puerto real es el de la app; dentro del contenedor se usa APP_PORT.
    src/server.ts:16:    const puertoHost = process.env.APP_PORT || config.port;
    Name           Length
    ----           ------
    contexto.ts       807
    loaders.ts          0
    schema.graphql   4988
    seguridad.ts     4570
    .gitkeep            0
    mesa.ts             0
    mutation.ts         0
    pedido.ts           0
    producto.ts         0
    query.ts            0
    reporte.ts          0
    resena.ts           0
    usuario.ts          0
    
    
    ✗ (1) • 421ms

## Activity

    $ docker compose exec app node -e "console.log(process.version); fetch('http://localhost:3000/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'{ __typename }'})}).then(async r=>console.log(r.status,(await r.text()).slice(0,300)))"
        foreach($script in 'test','test:seguridad','check:security','typecheck'){
        Write-Output "BEGIN $script"
        if($script -eq 'test'){docker compose exec app npm test}else{docker compose exec app npm run $script}
        Write-Output "END $script $LASTEXITCODE"
        }
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ docker compose exec app node -e "console.log(process.version); fetch('http://localhost:3000/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'{ __typename }'})}).then(async r=>console.log(r.status,(await r.text()).slice(0,300)))"
        foreach($script in 'test','test:seguridad','check:security','typecheck'){
        Write-Output "BEGIN $script"
        if($script -eq 'test'){docker compose exec app npm test}else{docker compose exec app npm run $script}
        Write-Output "END $script $LASTEXITCODE"
        }
    v22.24.0
    404 <!DOCTYPE html>
    <html lang="en">
    <head>
    <meta charset="utf-8">
    <title>Error</title>
    </head>
    <body>
    <pre>Cannot POST /graphql</pre>
    </body>
    </html>
    
    BEGIN test
    
    > cafeteria-origen@1.0.0 test
    > node --import tsx --test --test-concurrency=1 tests/productos.test.ts tests/pedidos.test.ts tests/auth.test.ts tests/reportes.test.ts tests/autorizacion.test.ts
    
    TAP version 13
    # Subtest: Autenticación
        # Subtest: el login con credenciales válidas devuelve la sesión
        ok 1 - el login con credenciales válidas devuelve la sesión
          ---
          duration_ms: 793.982624
          type: 'test'
          ...
        # Subtest: GET /api/auth/yo devuelve el usuario de la sesión
        ok 2 - GET /api/auth/yo devuelve el usuario de la sesión
          ---
          duration_ms: 743.685054
          type: 'test'
          ...
        # Subtest: un password incorrecto es rechazado
        ok 3 - un password incorrecto es rechazado
          ---
          duration_ms: 742.122152
          type: 'test'
          ...
        # Subtest: un usuario inexistente es rechazado
        ok 4 - un usuario inexistente es rechazado
          ---
          duration_ms: 9.693135
          type: 'test'
          ...
        # Subtest: sin sesión, /api/auth/yo responde 401
        ok 5 - sin sesión, /api/auth/yo responde 401
          ---
          duration_ms: 3.348507
          type: 'test'
          ...
        # Subtest: el logout responde 200
        ok 6 - el logout responde 200
          ---
          duration_ms: 749.242252
          type: 'test'
          ...
        1..6
    ok 1 - Autenticación
      ---
      duration_ms: 3382.288301
      type: 'suite'
      ...
    # [graphql] connect ECONNREFUSED 127.0.0.1:5432
    # [graphql] connect ECONNREFUSED 127.0.0.1:5432
    # [graphql] syntax error at or near "OR" in SELECT * FROM usuarios WHERE username = 'x' OR 1=1 --<script>alert(1)</script>'
    # Subtest: Requisito Operaciones públicas: el contexto tiene usuario null sin sesión
    ok 2 - Requisito Operaciones públicas: el contexto tiene usuario null sin sesión
      ---
      duration_ms: 1.233333
      type: 'test'
      ...
    # Subtest: Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión
    ok 3 - Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión
      ---
      duration_ms: 0.445792
      type: 'test'
      ...
    # Subtest: Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión
    ok 4 - Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión
      ---
      duration_ms: 0.606791
      type: 'test'
      ...
    # Subtest: Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión
    ok 5 - Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión
      ---
      duration_ms: 0.214945
      type: 'test'
      ...
    # Subtest: Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza UNAUTHENTICATED sin sesión
    ok 6 - Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza UNAUTHENTICATED sin sesión
      ---
      duration_ms: 0.560145
      type: 'test'
      ...
    # Subtest: Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE
    ok 7 - Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE
      ---
      duration_ms: 0.297922
      type: 'test'
      ...
    # Subtest: Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol devuelve el usuario con MOZO
    ok 8 - Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol devuelve el usuario con MOZO
      ---
      duration_ms: 0.103969
      type: 'test'
      ...
    # Subtest: Requisito Cambio de estado de pedidos restringido a BARISTA y ADMIN: requerirRol lanza FORBIDDEN con MOZO
    ok 9 - Requisito Cambio de estado de pedidos restringido a BARISTA y ADMIN: requerirRol lanza FORBIDDEN con MOZO
      ---
      duration_ms: 0.169822
      type: 'test'
      ...
    # Subtest: Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE
    ok 10 - Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE
      ---
      duration_ms: 0.243511
      type: 'test'
      ...
    # Subtest: Requisito Operaciones exclusivas de ADMIN: requerirRol lanza FORBIDDEN con BARISTA
    ok 11 - Requisito Operaciones exclusivas de ADMIN: requerirRol lanza FORBIDDEN con BARISTA
      ---
      duration_ms: 0.304025
      type: 'test'
      ...
    # Subtest: Requisito Operaciones exclusivas de ADMIN: requerirRol devuelve el usuario con ADMIN
    ok 12 - Requisito Operaciones exclusivas de ADMIN: requerirRol devuelve el usuario con ADMIN
      ---
      duration_ms: 0.129356
      type: 'test'
      ...
    # Subtest: Requisito Operaciones exclusivas de ADMIN: requerirRol acepta el rol en mayúsculas del enum GraphQL
    ok 13 - Requisito Operaciones exclusivas de ADMIN: requerirRol acepta el rol en mayúsculas del enum GraphQL
      ---
      duration_ms: 0.086416
      type: 'test'
      ...
    # Subtest: Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false sin sesión
    ok 14 - Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false sin sesión
      ---
      duration_ms: 0.853919
      type: 'test'
      ...
    # Subtest: Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false con CLIENTE
    ok 15 - Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false con CLIENTE
      ---
      duration_ms: 0.125449
      type: 'test'
      ...
    # Subtest: Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve true con BARISTA, MOZO y ADMIN
    ok 16 - Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve true con BARISTA, MOZO y ADMIN
      ---
      duration_ms: 0.094036
      type: 'test'
      ...
    # Subtest: Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol no lanza errores
    ok 17 - Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol no lanza errores
      ---
      duration_ms: 0.158967
      type: 'test'
      ...
    # Subtest: Decisión 31: formatError convierte GRAPHQL_VALIDATION_FAILED en BAD_USER_INPUT
    ok 18 - Decisión 31: formatError convierte GRAPHQL_VALIDATION_FAILED en BAD_USER_INPUT
      ---
      duration_ms: 0.171615
      type: 'test'
      ...
    # Subtest: Decisión 30: formatError usa el mensaje fijo de cada código esperado
    ok 19 - Decisión 30: formatError usa el mensaje fijo de cada código esperado
      ---
      duration_ms: 0.299539
      type: 'test'
      ...
    # Subtest: Decisión 31: formatError convierte un error sin código esperado en INTERNAL_SERVER_ERROR
    ok 20 - Decisión 31: formatError convierte un error sin código esperado en INTERNAL_SERVER_ERROR
      ---
      duration_ms: 0.67578
      type: 'test'
      ...
    # Subtest: Decisión 31: formatError no incluye stacktrace, texto de SQL ni el valor de la entrada
    ok 21 - Decisión 31: formatError no incluye stacktrace, texto de SQL ni el valor de la entrada
      ---
      duration_ms: 0.381334
      type: 'test'
      ...
    # Subtest: Pedidos
        # Subtest: POST /api/pedidos calcula el total del pedido
        ok 1 - POST /api/pedidos calcula el total del pedido
          ---
          duration_ms: 49.466706
          type: 'test'
          ...
        # Subtest: el total es la suma de calcularPrecio() por cantidad
        ok 2 - el total es la suma de calcularPrecio() por cantidad
          ---
          duration_ms: 20.437596
          type: 'test'
          ...
        # Subtest: GET /api/pedidos lista los pedidos de todas las mesas
        ok 3 - GET /api/pedidos lista los pedidos de todas las mesas
          ---
          duration_ms: 4.826566
          type: 'test'
          ...
        # Subtest: GET /api/pedidos/:id devuelve el pedido con sus items
        ok 4 - GET /api/pedidos/:id devuelve el pedido con sus items
          ---
          duration_ms: 22.260387
          type: 'test'
          ...
        # Subtest: el estado de un pedido se puede actualizar
        ok 5 - el estado de un pedido se puede actualizar
          ---
          duration_ms: 42.711275
          type: 'test'
          ...
        1..5
    ok 22 - Pedidos
      ---
      duration_ms: 484.635328
      type: 'suite'
      ...
    # Subtest: Catálogo de productos
        # Subtest: GET /api/productos devuelve el catálogo completo
        ok 1 - GET /api/productos devuelve el catálogo completo
          ---
          duration_ms: 18.706525
          type: 'test'
          ...
        # Subtest: el catálogo incluye café de los tres orígenes y pastelería
        ok 2 - el catálogo incluye café de los tres orígenes y pastelería
          ---
          duration_ms: 5.670896
          type: 'test'
          ...
        # Subtest: GET /api/productos?tipo=espresso devuelve los 9 espressos
        ok 3 - GET /api/productos?tipo=espresso devuelve los 9 espressos
          ---
          duration_ms: 4.687805
          type: 'test'
          ...
        # Subtest: GET /api/productos?tipo=pasteleria devuelve 2 productos
        ok 4 - GET /api/productos?tipo=pasteleria devuelve 2 productos
          ---
          duration_ms: 6.364564
          type: 'test'
          ...
        # Subtest: GET /api/productos?variedad=Colombia filtra por origen
        ok 5 - GET /api/productos?variedad=Colombia filtra por origen
          ---
          duration_ms: 4.782209
          type: 'test'
          ...
        # Subtest: el precio final se calcula como costo del café + precio base
        ok 6 - el precio final se calcula como costo del café + precio base
          ---
          duration_ms: 4.57697
          type: 'test'
          ...
        # Subtest: los precios del parcial se respetan en todo el catálogo
        ok 7 - los precios del parcial se respetan en todo el catálogo
          ---
          duration_ms: 5.14961
          type: 'test'
          ...
        # Subtest: GET /api/productos/:id devuelve un producto
        ok 8 - GET /api/productos/:id devuelve un producto
          ---
          duration_ms: 9.965529
          type: 'test'
          ...
        # Subtest: GET /api/productos/:id inexistente devuelve 404
        ok 9 - GET /api/productos/:id inexistente devuelve 404
          ---
          duration_ms: 4.994015
          type: 'test'
          ...
        1..9
    ok 23 - Catálogo de productos
      ---
      duration_ms: 406.570667
      type: 'suite'
      ...
    # Subtest: Reportes
        # Subtest: GET /api/reportes/facturacion devuelve el total facturado
        ok 1 - GET /api/reportes/facturacion devuelve el total facturado
          ---
          duration_ms: 16.347959
          type: 'test'
          ...
        # Subtest: la facturación crece al crear un pedido
        ok 2 - la facturación crece al crear un pedido
          ---
          duration_ms: 43.068017
          type: 'test'
          ...
        # Subtest: GET /api/reportes/cantidad-vendida agrupa por tipo
        ok 3 - GET /api/reportes/cantidad-vendida agrupa por tipo
          ---
          duration_ms: 6.946153
          type: 'test'
          ...
        # Subtest: GET /api/reportes/mas-vendido devuelve el producto más vendido
        ok 4 - GET /api/reportes/mas-vendido devuelve el producto más vendido
          ---
          duration_ms: 4.536349
          type: 'test'
          ...
        # Subtest: GET /api/reportes/ventas-por-variedad filtra por origen
        ok 5 - GET /api/reportes/ventas-por-variedad filtra por origen
          ---
          duration_ms: 5.484595
          type: 'test'
          ...
        1..5
    ok 24 - Reportes
      ---
      duration_ms: 410.482825
      type: 'suite'
      ...
    # Subtest: Sitio web
        # Subtest: la página principal se sirve
        ok 1 - la página principal se sirve
          ---
          duration_ms: 8.139628
          type: 'test'
          ...
        # Subtest: el panel de administración se sirve
        ok 2 - el panel de administración se sirve
          ---
          duration_ms: 5.02255
          type: 'test'
          ...
        # Subtest: GET /api/salud responde ok
        ok 3 - GET /api/salud responde ok
          ---
          duration_ms: 3.596989
          type: 'test'
          ...
        1..3
    ok 25 - Sitio web
      ---
      duration_ms: 17.237052
      type: 'suite'
      ...
    1..25
    # tests 48
    # suites 5
    # pass 48
    # fail 0
    # cancelled 0
    # skipped 0
    # todo 0
    # duration_ms 6598.050388
    END test 0
    BEGIN test:seguridad
    
    > cafeteria-origen@1.0.0 test:seguridad
    > node --import tsx --test --test-concurrency=1 tests/seguridad.test.ts tests/seguridad-login.test.ts tests/seguridad-fuerza-bruta.test.ts
    
    TAP version 13
    # Subtest: Seguridad · Fuerza bruta
        # Subtest: el login bloquea o limita los intentos repetidos
        ok 1 - el login bloquea o limita los intentos repetidos
          ---
          duration_ms: 1805.263532
          type: 'test'
          ...
        # Subtest: el login correcto sigue funcionando después de un bloqueo
        ok 2 - el login correcto sigue funcionando después de un bloqueo
          ---
          duration_ms: 2.514114
          type: 'test'
          ...
        1..2
    ok 1 - Seguridad · Fuerza bruta
      ---
      duration_ms: 2180.436484
      type: 'suite'
      ...
    # Subtest: Seguridad · Login
        # Subtest: los mensajes de login son genéricos (sin enumeración de usuarios)
        ok 1 - los mensajes de login son genéricos (sin enumeración de usuarios)
          ---
          duration_ms: 763.584032
          type: 'test'
          ...
        # Subtest: el login NO acepta el bypass con payload SQL
        ok 2 - el login NO acepta el bypass con payload SQL
          ---
          duration_ms: 20.015513
          type: 'test'
          ...
        # Subtest: el login NO acepta el payload que comenta la contraseña
        ok 3 - el login NO acepta el payload que comenta la contraseña
          ---
          duration_ms: 14.574501
          type: 'test'
          ...
        1..3
    ok 2 - Seguridad · Login
      ---
      duration_ms: 1145.510941
      type: 'suite'
      ...
    # Subtest: Seguridad · Inyección SQL
        # Subtest: la búsqueda del catálogo NO se puede ampliar con SQL
        ok 1 - la búsqueda del catálogo NO se puede ampliar con SQL
          ---
          duration_ms: 19.03769
          type: 'test'
          ...
        # Subtest: el filtro por origen NO se puede ampliar con SQL
        ok 2 - el filtro por origen NO se puede ampliar con SQL
          ---
          duration_ms: 5.806872
          type: 'test'
          ...
        # Subtest: el filtro por mesa NO se puede ampliar con SQL
        ok 3 - el filtro por mesa NO se puede ampliar con SQL
          ---
          duration_ms: 4.402078
          type: 'test'
          ...
    # [error] Variedad no permitida
        # Subtest: el reporte por origen NO filtra otras tablas con UNION
        ok 4 - el reporte por origen NO filtra otras tablas con UNION
          ---
          duration_ms: 5.097869
          type: 'test'
          ...
        # Subtest: la aplicación NO se conecta con un superusuario de la base
        ok 5 - la aplicación NO se conecta con un superusuario de la base
          ---
          duration_ms: 2.637763
          type: 'test'
          ...
        1..5
    ok 3 - Seguridad · Inyección SQL
      ---
      duration_ms: 377.10586
      type: 'suite'
      ...
    # Subtest: Seguridad · Cross-Site Scripting
        # Subtest: el servidor NO devuelve HTML sin escapar en los errores
        ok 1 - el servidor NO devuelve HTML sin escapar en los errores
          ---
          duration_ms: 3.972415
          type: 'test'
          ...
        # Subtest: el login NO devuelve HTML sin escapar en el mensaje de error
        ok 2 - el login NO devuelve HTML sin escapar en el mensaje de error
          ---
          duration_ms: 26.520746
          type: 'test'
          ...
        # Subtest: el cliente NO inserta datos con innerHTML
        ok 3 - el cliente NO inserta datos con innerHTML
          ---
          duration_ms: 6.042718
          type: 'test'
          ...
        1..3
    ok 4 - Seguridad · Cross-Site Scripting
      ---
      duration_ms: 349.572633
      type: 'suite'
      ...
    # Subtest: Seguridad · CSRF
        # Subtest: existe un token anti-CSRF y las peticiones sin token se rechazan
        ok 1 - existe un token anti-CSRF y las peticiones sin token se rechazan
          ---
          duration_ms: 761.032246
          type: 'test'
          ...
        1..1
    ok 5 - Seguridad · CSRF
      ---
      duration_ms: 1080.767187
      type: 'suite'
      ...
    # [error] La cantidad debe ser un entero entre 1 y 100.
    # Subtest: Seguridad · Validación de entrada
        # Subtest: no se aceptan cantidades negativas
        ok 1 - no se aceptan cantidades negativas
          ---
          duration_ms: 5.496517
          type: 'test'
          ...
    # [error] La cantidad debe ser un entero entre 1 y 100.
        # Subtest: no se aceptan cantidades no numéricas
        ok 2 - no se aceptan cantidades no numéricas
          ---
          duration_ms: 6.045663
          type: 'test'
          ...
    # [error] La reseña debe tener entre 3 y 1000 caracteres.
        # Subtest: no se aceptan reseñas sin límite de longitud
        ok 3 - no se aceptan reseñas sin límite de longitud
          ---
          duration_ms: 2.924542
          type: 'test'
          ...
        # Subtest: no se aceptan archivos ejecutables ni se escribe fuera de uploads
        ok 4 - no se aceptan archivos ejecutables ni se escribe fuera de uploads
          ---
          duration_ms: 746.638088
          type: 'test'
          ...
        1..4
    ok 6 - Seguridad · Validación de entrada
      ---
      duration_ms: 1069.060925
      type: 'suite'
      ...
    # Subtest: Seguridad · Autenticación y sesiones
        # Subtest: las contraseñas NO se guardan en texto plano
        ok 1 - las contraseñas NO se guardan en texto plano
          ---
          duration_ms: 3.781822
          type: 'test'
          ...
        # Subtest: la cookie de sesión lleva HttpOnly, Secure y SameSite
        ok 2 - la cookie de sesión lleva HttpOnly, Secure y SameSite
          ---
          duration_ms: 737.987652
          type: 'test'
          ...
        # Subtest: el identificador de sesión es aleatorio y no predecible
        ok 3 - el identificador de sesión es aleatorio y no predecible
          ---
          duration_ms: 1206.812409
          type: 'test'
          ...
        # Subtest: el logout invalida la sesión en el servidor
        ok 4 - el logout invalida la sesión en el servidor
          ---
          duration_ms: 745.268924
          type: 'test'
          ...
        # Subtest: un usuario sin rol admin NO puede entrar al panel
        ok 5 - un usuario sin rol admin NO puede entrar al panel
          ---
          duration_ms: 746.695808
          type: 'test'
          ...
        # Subtest: un usuario NO puede cambiar su propio rol a admin
        ok 6 - un usuario NO puede cambiar su propio rol a admin
          ---
          duration_ms: 744.167475
          type: 'test'
          ...
        1..6
    ok 7 - Seguridad · Autenticación y sesiones
      ---
      duration_ms: 4505.646178
      type: 'suite'
      ...
    # Subtest: Seguridad · Inyección de comandos
        # Subtest: el endpoint de conexión NO ejecuta el comando inyectado
        ok 1 - el endpoint de conexión NO ejecuta el comando inyectado
          ---
          duration_ms: 749.188306
          type: 'test'
          ...
        # Subtest: el endpoint de conexión NO ejecuta un segundo comando encadenado
        ok 2 - el endpoint de conexión NO ejecuta un segundo comando encadenado
          ---
          duration_ms: 738.728068
          type: 'test'
          ...
        1..2
    ok 8 - Seguridad · Inyección de comandos
      ---
      duration_ms: 1795.970959
      type: 'suite'
      ...
    # Subtest: Seguridad · Configuración y exposición de información
        # Subtest: el endpoint de diagnóstico NO expone secretos
        ok 1 - el endpoint de diagnóstico NO expone secretos
          ---
          duration_ms: 2.849799
          type: 'test'
          ...
    # [error] El producto solicitado no existe.
        # Subtest: la API NO devuelve stack traces al cliente
        ok 2 - la API NO devuelve stack traces al cliente
          ---
          duration_ms: 4.185672
          type: 'test'
          ...
        # Subtest: el sitio envía cabeceras de seguridad
        ok 3 - el sitio envía cabeceras de seguridad
          ---
          duration_ms: 6.136526
          type: 'test'
          ...
        1..3
    ok 9 - Seguridad · Configuración y exposición de información
      ---
      duration_ms: 328.242302
      type: 'suite'
      ...
    1..9
    # tests 29
    # suites 9
    # pass 29
    # fail 0
    # cancelled 0
    # skipped 0
    # todo 0
    # duration_ms 14073.321996
    END test:seguridad 0
    BEGIN check:security
    
    > cafeteria-origen@1.0.0 check:security
    > node --import tsx scripts/check-security.ts
    
    
      CHECKLIST DE SEGURIDAD — CAFETERÍA ORIGEN
      ────────────────────────────────────────────────────────────
    
      INYECCIÓN SQL
        ✔ SQLI-01   Ninguna consulta SQL interpola la entrada del usuario
        ✔ SQLI-02   La capa de servicios usa consultas parametrizadas
        ✔ SQLI-03   La base de datos no acepta conexiones sin contraseña
        ✔ SQLI-04   El puerto de la base de datos no está publicado al host
        ✔ SQLI-05   La aplicación no se conecta con el superusuario
    
      XSS
        ✔ XSS-01    El cliente no inyecta datos con innerHTML
        ✔ XSS-02    Los mensajes de error del servidor no reflejan la entrada
        ✔ XSS-03    Hay una Content Security Policy configurada
        ✔ XSS-04    El contenido enviado por el usuario se acota en el servidor
    
      CSRF
        ✔ CSRF-01   Existe un token anti-CSRF
        ✔ CSRF-02   La cookie de sesión usa SameSite
        ✔ CSRF-03   Se verifica el origen de las peticiones que cambian estado
        ✔ CSRF-04   Las operaciones que cambian estado no se hacen con GET
    
      VALIDACIÓN DE ENTRADA
        ✔ VAL-01    Los ids de las rutas se validan como enteros
        ✔ VAL-02    Se validan tipo, longitud y rango de las entradas
        ✔ VAL-03    Se usan listas blancas de valores permitidos
        ✔ VAL-04    La carga de archivos valida la extensión
        ✔ VAL-05    La carga de archivos limita el tamaño
        ✔ VAL-06    No se filtran stack traces al cliente
    
      AUTENTICACIÓN Y SESIONES
        ✔ AUTH-01   Las contraseñas se hashean con bcrypt y salt
        ✔ AUTH-02   La carga inicial de usuarios hashea las contraseñas
        ✔ AUTH-03   El login compara la contraseña con bcrypt
        ✔ AUTH-04   Hay protección contra fuerza bruta
        ✔ AUTH-05   La cookie de sesión es HttpOnly
        ✔ AUTH-06   La cookie de sesión es Secure y SameSite
        ✔ AUTH-07   El identificador de sesión no es un contador
        ✔ AUTH-08   El identificador de sesión es aleatorio
        ✔ AUTH-09   Las sesiones tienen fecha de vencimiento
        ✔ AUTH-10   La expiración de la sesión está calculada
        ✔ AUTH-11   El logout invalida la sesión en el servidor
        ✔ AUTH-12   Los mensajes de login son genéricos
        ○ AUTH-13   No hay credenciales triviales de fábrica
                   → se encontró en src/inicializar.ts:27
                     src/inicializar.ts:27  password: '[REDACTADO]'
                   Qué hacer: Las cuentas de ejemplo no deberían usar contraseñas triviales (admin/admin, cliente/cliente...) ni quedar activadas por defecto en producción.
        ✔ AUTH-14   Las rutas de administración exigen el rol admin
        ○ AUTH-15   El rol de un usuario no se acepta sin verificar
                   → no se encontró la implementación
                   Qué hacer: La actualización de usuarios debe comprobar el rol de quien la pide antes de cambiar el campo "rol" (escalada de privilegios).
    
      INYECCIÓN DE COMANDOS
        ✔ CMD-01    No se ejecutan comandos con la entrada del usuario
        ✔ CMD-02    El comando se ejecuta sin shell y con argumentos separados
        ✔ CMD-03    El host se valida contra una lista blanca
    
      CONFIGURACIÓN
        ✔ CFG-01    Se usan cabeceras de seguridad (helmet)
        ✔ CFG-02    No hay secretos escritos en el código
        ✔ CFG-03    El endpoint de diagnóstico está protegido
        ✔ CFG-04    El diagnóstico no filtra variables de entorno
        ○ CFG-05    El contenedor no corre como root
                   → no se encontró la implementación
                   Qué hacer: Crear un usuario sin privilegios en el Dockerfile y usarlo con USER.
    
      ────────────────────────────────────────────────────────────
      ✔ Todos los controles críticos están cubiertos (37/37).
      ○ 3 control(es) recomendado(s) pendientes.
    
      Recordá: este script sólo analiza el código. No explotás nada,
      observás los síntomas desde la interfaz y recién ahí corregís.
    
    END check:security 0
    BEGIN typecheck
    
    > cafeteria-origen@1.0.0 typecheck
    > tsc --noEmit
    
    END typecheck 0
    ✓ • 24.43s

## Assistant

Los cuatro comandos terminaron con código 0, pero `POST /graphql` devolvió 404. Voy a revisar qué incorporó el merge de `servidor-graphql` y si la batería ejecutada incluye las pruebas específicas de seguridad del catálogo.

## Activity

    $ git diff --stat 5c79a2c^1 5c79a2c | Select-Object -Last 18; git branch -a --contains 2851d15; rg -n 'graphql|Apollo|router|app.use' src/app.ts; rg --files | Select-String 'codegen|generated|servidor-graphql.test'; docker compose exec app npm ls --depth=0 @apollo/server graphql @graphql-codegen/cli dataloader zod; Get-Content tests/catalogo-seguridad.test.ts; git status -sb
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ git diff --stat 5c79a2c^1 5c79a2c | Select-Object -Last 18; git branch -a --contains 2851d15; rg -n 'graphql|Apollo|router|app.use' src/app.ts; rg --files | Select-String 'codegen|generated|servidor-graphql.test'; docker compose exec app npm ls --depth=0 @apollo/server graphql @graphql-codegen/cli dataloader zod; Get-Content tests/catalogo-seguridad.test.ts; git status -sb
     Dockerfile                                         |   5 +-
     decisiones.md                                      |   1 +
     openspec/changes/servidor-graphql/.openspec.yaml   |   2 +
     openspec/changes/servidor-graphql/design.md        | 193 ++++++
     openspec/changes/servidor-graphql/proposal.md      |  41 ++
     .../specs/servidor-graphql/spec.md                 | 123 ++++
     openspec/changes/servidor-graphql/tasks.md         | 147 ++++
     package-lock.json                                  | 763 ++++++++++++++++++++-
     package.json                                       |   1 +
     scripts/verificar-csrf.sh                          |  67 ++
     10 files changed, 1322 insertions(+), 21 deletions(-)
      dev
    * feat/catalogo-productos-impl
      remotes/origin/dev
    27:app.use(
    46:app.use(express.json({ limit: '1mb' }));
    47:app.use(express.urlencoded({ extended: true }));
    50:app.use('/uploads', express.static(config.uploadsDir));
    53:app.use(express.static(path.join(__dirname, 'public')));
    60:app.use('/api/auth', authRoutes);
    61:app.use('/api/productos', productosRoutes);
    62:app.use('/api/pedidos', pedidosRoutes);
    63:app.use('/api/reportes', reportesRoutes);
    64:app.use('/api/comentarios', comentariosRoutes);
    65:app.use('/api/admin', adminRoutes);
    66:app.use('/api/_diagnostico', debugRoutes);
    68:app.use('/api', rutaNoEncontrada);
    70:app.use(manejadorErrores);
    cafeteria-origen@1.0.0 /app
    +-- @apollo/server@4.13.0
    `-- graphql@16.15.0
    
    import { test } from 'node:test';
    import assert from 'node:assert/strict';
    
    import { listar, obtener } from '../src/services/catalogo.service';
    
    test('RED - el filtro tipo no permite inyeccion SQL', async () => {
      const tipoMalicioso = "cafe' OR '1'='1";
    
      const productos = await listar({ tipo: tipoMalicioso });
    
      assert.equal(
        productos.length,
        0,
        'El filtro tipo devolvio productos que no coinciden con el valor solicitado'
      );
    });
    
    test('RED - obtener no permite inyeccion SQL en el ID', async () => {
      const idMalicioso = "1' OR '1'='1";
    
      const producto = await obtener(idMalicioso);
    
      assert.equal(
        producto,
        null,
        'Se obtuvo un producto utilizando un ID con inyeccion SQL'
      );
    });
    ## feat/catalogo-productos-impl
    ✓ • 799ms

## Activity

    $ docker compose exec app node --import tsx --test tests/catalogo-seguridad.test.ts; git status -sb
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ docker compose exec app node --import tsx --test tests/catalogo-seguridad.test.ts; git status -sb
    TAP version 13
    # Subtest: RED - el filtro tipo no permite inyeccion SQL
    ok 1 - RED - el filtro tipo no permite inyeccion SQL
      ---
      duration_ms: 26.191557
      type: 'test'
      ...
    # Subtest: RED - obtener no permite inyeccion SQL en el ID
    ok 2 - RED - obtener no permite inyeccion SQL en el ID
      ---
      duration_ms: 0.27716
      type: 'test'
      ...
    1..2
    # tests 2
    # suites 0
    # pass 2
    # fail 0
    # cancelled 0
    # skipped 0
    # todo 0
    # duration_ms 30292.76339
    ## feat/catalogo-productos-impl
    ✓ • 30.57s

## Assistant

# Verificaciones iniciales — `catalogo-productos`

**Rama:** `feat/catalogo-productos-impl`  
**Resultado general:** las verificaciones existentes están en verde, pero hay un impedimento para comenzar la implementación del catálogo GraphQL.

## 1. Tarea 1.1 — Servidor GraphQL ❌

Confirmé que la rama contiene los dos merges correspondientes.

| PR | Descripción | Commit |
|---|---|---|
| #26 | `servidor-graphql` | `5c79a2c` |
| #27 | `catalogo-productos` | `2851d15` |

El historial confirma el merge de la especificación. No pude verificar independientemente las aprobaciones individuales del PR.

### Consulta ejecutada

```graphql
query {
  __typename
}
```

**Respuesta esperada:**

```json
{
  "data": {
    "__typename": "Query"
  }
}
```

**Respuesta obtenida:**

```text
HTTP 404 Not Found
Cannot POST /graphql
```

### Causa identificada

El PR #26 incorporó la planificación de `servidor-graphql`, dependencias y configuración, pero todavía no incorporó la implementación del servidor GraphQL.

En `src/app.ts` siguen registradas únicamente las rutas REST. Los archivos de resolvers están vacíos.

## 2. Tarea 1.2 — Línea de base ✅

Ejecuté los cuatro comandos establecidos en la sección 5 de `tasks.md`.

| Comando | Resultado | Estado |
|---|---|---|
| `docker compose exec app npm test` | 48/48 tests | ✅ |
| `docker compose exec app npm run test:seguridad` | 29/29 tests | ✅ |
| `docker compose exec app npm run check:security` | 37/37 controles críticos | ✅ |
| `docker compose exec app npm run typecheck` | Sin errores | ✅ |

Los cuatro finalizaron con código de salida `0`.

### Pruebas específicas del catálogo

Detecté que `tests/catalogo-seguridad.test.ts` no está incluido en los scripts anteriores. Lo ejecuté por separado para completar la verificación solicitada.

| Pruebas | Resultado |
|---|---|
| Catálogo REST de productos | ✅ 9/9 |
| Seguridad específica del catálogo | ✅ 2/2 |
| Seguridad de búsqueda del catálogo | ✅ Aprobada |

**Total de tests ejecutados: 79 aprobados, 0 fallidos.**

Estos resultados corresponden a la funcionalidad existente. Los 23 criterios GraphQL del change todavía no están implementados ni evaluados.

### Observaciones del checklist de seguridad

Los 37 controles críticos están cubiertos. Permanecen tres controles recomendados pendientes.

| Código | Descripción |
|---|---|
| `AUTH-13` | Ausencia de credenciales triviales de fábrica. |
| `AUTH-15` | Verificación del rol del usuario. |
| `CFG-05` | Ejecución del contenedor sin privilegios de root. |

Son observaciones preexistentes de la línea de base.

## 3. Infraestructura disponible

| Componente | Estado |
|---|---|
| Docker Compose | ✅ Operativo |
| Contenedor `origen_app` | ✅ Healthy |
| PostgreSQL 16 | ✅ Healthy |
| Node.js 22.24.0 | ✅ Disponible |
| Apollo Server 4.13.0 | ✅ Instalado |
| GraphQL 16.15.0 | ✅ Instalado |
| Esquema `schema.graphql` | ✅ Disponible |
| Servicio `catalogo.service.ts` | ✅ Disponible |
| Función `calcularPrecio` | ✅ Disponible |
| Contexto y seguridad GraphQL | ✅ Archivos presentes |
| Endpoint `/graphql` | ❌ No disponible |
| Integración Apollo con Express | ❌ Pendiente |
| Resolvers de Query y Producto | ⏳ Archivos vacíos |
| GraphQL Code Generator | ❌ No instalado |
| Tipos generados desde el esquema | ❌ No encontrados |
| DataLoader | ❌ No instalado |
| Zod | ❌ No instalado |

## 4. Dependencias e impedimentos

### 🔴 Bloqueante principal — `servidor-graphql`

Es necesario que esté disponible la implementación del servidor GraphQL antes de iniciar los tests de integración del catálogo.

De lo contrario, los tests fallarían por el HTTP 404 de la infraestructura y no permitirían demostrar correctamente el estado RED de los criterios de aceptación.

Esto coincide con lo establecido en `design.md`.

### 🟠 Dependencia pendiente — GraphQL Code Generator

El proyecto exige resolvers tipados mediante tipos generados desde el esquema. Actualmente no encontré la herramienta ni los tipos generados.

Debe resolverse esta dependencia antes de implementar los resolvers conforme a `AGENTS.md`.

### 🟡 Dependencias generales — Zod y DataLoader

Ambas están pendientes de instalación, aunque su ausencia no constituye necesariamente un bloqueo directo para estas dos consultas públicas. El catálogo puede reutilizar el servicio existente sin consultas adicionales por producto, y el alcance actual no incluye mutaciones.

## 5. Estado final

| Tarea | Resultado |
|---|---|
| 1.1 — Verificación del servidor GraphQL | ❌ Bloqueada |
| 1.2 — Ejecución de la línea de base | ✅ Verificada |
| Registro de resultados en el PR | Pendiente |
| Tareas marcadas en `tasks.md` | 0/12 |

**Recomendación:** esperar la integración de la implementación de `servidor-graphql` en `dev` y confirmar cómo se resolverá GraphQL Code Generator antes de comenzar el ciclo RED → GREEN del catálogo.

### Integridad del proyecto

- Sin modificaciones de archivos.
- Sin implementación de código.
- Sin escritura de tests.
- Sin instalación de dependencias.
- Sin tareas marcadas.
- Sin commits.
- Directorio de trabajo limpio.

**No avancé más allá de las verificaciones de las tareas 1.1 y 1.2.**

## User

Creá el change crear-pedido en la rama feat/crear-pedido (TP final Cafetería Origen, GraphQL), utilizando openspec-propose.

Leé AGENTS.md, decisiones.md, openspec/config.yaml y src/graphql/schema.graphql antes de hacer nada. Revisá el servicio de pedidos, los tests existentes y el change autorizacion-rol.

Alcance: funcionalidad 4 de la consigna.

- crearPedido pública, sin sesión obligatoria.

- mesaId y cliente opcionales, según decisiones.md.

- Entre 1 y 20 ítems por pedido.

- Cantidades enteras entre 1 y 20.

- Validación de entrada con Zod.

- Cálculo del total reutilizando calcularPrecio.

- Creación del pedido en estado PENDIENTE.

- Mesa o producto inexistente devuelve BAD_USER_INPUT.

## Assistant

Voy a leer primero los cuatro archivos indicados y después usar `openspec-propose` para contrastar el alcance con el servicio, los tests y `autorizacion-rol`. El trabajo se limitará a la planificación.

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/config.yaml,src/graphql/schema.graphql
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/config.yaml,src/graphql/schema.graphql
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
    # Las decisiones de diseño que justifican cada parte están en decisiones.md.
    
    # ---------- Enums ----------
    
    enum TipoProducto {
      EXPRESO
      FILTRADO
      PASTELERIA
    }
    
    enum EstadoPedido {
      PENDIENTE
      EN_PREPARACION
      LISTO
      ENTREGADO
      CANCELADO
    }
    
    enum Rol {
      ADMIN
      BARISTA
      MOZO
      CLIENTE
    }
    
    # ---------- Catálogo ----------
    
    type Variedad {
      nombre: String!
      descripcion: String!
    }
    
    type Producto {
      id: ID!
      tipo: TipoProducto!
      nombre: String!
      tamanio: String
      gramosCafe: Int
      variedad: Variedad
      precioBase: Int!
      precioPorGramo: Int!
      descripcion: String
      precio: Int!                    # resultado de calcularPrecio(), en pesos
    }
    
    # ---------- Pedidos y mesas ----------
    
    type ItemPedido {
      producto: Producto!
      cantidad: Int!
      subtotal: Int!
    }
    
    type Mesa {
      numero: Int!
      pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    }
    
    type Pedido {
      id: ID!
      mesa: Mesa                      # null = para retirar en la barra
      cliente: String                 # solo BARISTA, MOZO, ADMIN
      estado: EstadoPedido!
      items: [ItemPedido!]!
      total: Int!
      creadoEn: String!
    }
    
    # ---------- Reseñas y usuarios ----------
    
    type Resena {
      id: ID!
      autor: String!
      texto: String!
      puntaje: Int!
      creadaEn: String!
    }
    
    type Usuario {
      id: ID!
      usuario: String!
      nombre: String
      rol: Rol!
    }
    
    # ---------- Reportes (ADMIN) ----------
    
    type Facturacion {
      facturado: Int!
      pedidos: Int!
    }
    
    type CantidadPorTipo {
      tipo: TipoProducto!
      unidades: Int!
    }
    
    type ProductoMasVendido {
      id: ID!
      nombre: String!
      tipo: TipoProducto!
      unidades: Int!
    }
    
    type ReporteOrigen {
      variedad: String!
      producto: String!
      unidades: Int!
      facturado: Int!
    }
    
    # ---------- Diagnóstico (ADMIN) ----------
    
    type ResultadoPing {
      comando: String!
      salida: String
      error: String
    }
    
    # ---------- Inputs ----------
    
    input FiltroProductos {
      tipo: TipoProducto
      origen: String
      texto: String
      precioMax: Int
    }
    
    input ItemPedidoInput {
      productoId: ID!
      cantidad: Int!                  # entero entre 1 y 20
    }
    
    input NuevoPedidoInput {
      mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
      cliente: String                 # 1 a 100 caracteres
      items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
    }
    
    input NuevoProductoInput {
      tipo: TipoProducto!
      nombre: String!
      tamanio: String
      gramosCafe: Int
      variedad: String
      precioBase: Int!
      precioPorGramo: Int!
      descripcion: String
      activo: Boolean
    }
    
    input ActualizarProductoInput {
      tipo: TipoProducto
      nombre: String
      tamanio: String
      gramosCafe: Int
      variedad: String
      precioBase: Int
      precioPorGramo: Int
      descripcion: String
      activo: Boolean
    }
    
    input ActualizarUsuarioInput {
      usuario: String
      nombre: String
      contrasena: String
      # El rol NO va acá. Se cambia en cambiarRol.
    }
    
    # ---------- Queries ----------
    
    type Query {
      # Públicas
      productos(filtro: FiltroProductos, limit: Int = 50): [Producto!]!
      producto(id: ID!): Producto                       # null si no existe
      variedades: [Variedad!]!
      pedido(id: ID!): Pedido                           # consultable sin login
      resenas(limit: Int = 50): [Resena!]!
      yo: Usuario                                       # null si no hay sesión
    
      # BARISTA, MOZO, ADMIN
      pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    
      # ADMIN
      usuarios: [Usuario!]!
      reportePorOrigen(origen: String, desde: String, hasta: String): [ReporteOrigen!]!
      facturacion(desde: String, hasta: String): Facturacion!
      cantidadVendidaPorTipo(desde: String, hasta: String): [CantidadPorTipo!]!
      masVendido(desde: String, hasta: String): ProductoMasVendido   # null si no hay ventas
      ticketPromedio(desde: String, hasta: String): Int!
    }
    
    # ---------- Mutations ----------
    
    type Mutation {
      # Sesión
      login(usuario: String!, contrasena: String!): Usuario!
      logout: Boolean!
      cambiarMiContrasena(nueva: String!): Usuario!       # sesión obligatoria
    
      # Pedidos
      crearPedido(input: NuevoPedidoInput!): Pedido!
      cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!   # BARISTA, ADMIN
    
      # Reseñas
      crearResena(texto: String!, puntaje: Int!): Resena!              # sesión obligatoria
      eliminarResena(id: ID!): Boolean!                                # ADMIN
    
      # Productos (ADMIN)
      crearProducto(input: NuevoProductoInput!): Producto!
      actualizarProducto(id: ID!, input: ActualizarProductoInput!): Producto!
      eliminarProducto(id: ID!): Boolean!
    
      # Usuarios (ADMIN)
      cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!     # nadie puede cambiarse su propio rol
      actualizarUsuario(id: ID!, input: ActualizarUsuarioInput!): Usuario!
    
      # Diagnóstico (ADMIN)
      probarConexion(host: String!): ResultadoPing!       # host validado con lista blanca
    }
    ✓ • 77ms

## User

Generá proposal.md, design.md, spec.md y tasks.md. Incluí el fragmento SDL correspondiente, los casos de error, los criterios CA-N y las tareas siguiendo el flujo SDD→TDD de AGENTS.md.

Tomá como referencia la estructura del change catalogo-productos.

Si encontrás decisiones pendientes o contradicciones, consultame antes de resolverlas.

Validá con openspec validate crear-pedido --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no instales dependencias, no modifiques otros changes ni hagas commits.

## Activity

    $ Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-propose/SKILL.md; git status -sb; git branch -a --list '*crear-pedido*'; openspec list --json; openspec instructions create --json; openspec list --specs; rg --files | Select-String 'pedidos|esquema.sql'
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-propose/SKILL.md; git status -sb; git branch -a --list '*crear-pedido*'; openspec list --json; openspec instructions create --json; openspec list --specs; rg --files | Select-String 'pedidos|esquema.sql'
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
    ## feat/crear-pedido
    * feat/crear-pedido
    {
      "changes": [
        {
          "name": "catalogo-productos",
          "completedTasks": 0,
          "totalTasks": 12,
          "lastModified": "2026-12-14T16:52:25.085Z",
          "status": "in-progress"
        },
        {
          "name": "sesion",
          "completedTasks": 0,
          "totalTasks": 0,
          "lastModified": "2026-12-14T15:25:36.626Z",
          "status": "no-tasks"
        },
        {
          "name": "servidor-graphql",
          "completedTasks": 1,
          "totalTasks": 30,
          "lastModified": "2026-12-14T15:25:36.624Z",
          "status": "in-progress"
        },
        {
          "name": "autorizacion-rol",
          "completedTasks": 16,
          "totalTasks": 16,
          "lastModified": "2026-12-14T15:25:36.620Z",
          "status": "complete"
        }
      ],
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    {
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.\n",
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    No specs found.
    
    tests\pedidos.test.ts
    docker\initdb\01-esquema.sql
    src\services\pedidos.service.ts
    src\routes\pedidos.routes.ts
    
    
    ✓ • 2.75s

## Activity

    $ Get-Content -Encoding UTF8 src/services/pedidos.service.ts,tests/pedidos.test.ts; rg -n 'mesa|cliente|pedido_id|producto_id|cantidad|estado' docker/initdb/01-esquema.sql; rg -n 'crearPedido|Pedido.cliente|CA-10|Mesa.pedidos' openspec/changes/autorizacion-rol; rg --no-filename '^## ' openspec/changes/catalogo-productos; rg -n 'pedido|cantidad' tests/seguridad.test.ts
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 src/services/pedidos.service.ts,tests/pedidos.test.ts; rg -n 'mesa|cliente|pedido_id|producto_id|cantidad|estado' docker/initdb/01-esquema.sql; rg -n 'crearPedido|Pedido.cliente|CA-10|Mesa.pedidos' openspec/changes/autorizacion-rol; rg --no-filename '^## ' openspec/changes/catalogo-productos; rg -n 'pedido|cantidad' tests/seguridad.test.ts
    import * as db from '../db';
    import { calcularPrecio } from '../catalogo';
    import type {
      Pedido,
      PedidoConItems,
      PedidoItem,
      Producto,
      ErrorHttp,
    } from '../tipos';
    /** Un renglón del pedido, tal como llega en el cuerpo de la petición. */
    export interface ItemPedido {
      productoId: number;
      cantidad: number;
    }
    
    /** Pedido nuevo, tal como llega en el cuerpo de la petición. */
    export interface NuevoPedido {
      mesa: string;
      cliente: string;
      items: ItemPedido[];
    }
    
    /** Id tal como llega en la URL (texto) o ya convertido. */
    type Id = number | string;
    
    /**
     * Servicio de pedidos.
     *
     * -----------------------------------------------------------------------------
     * FALLA — Validación de entrada débil o insuficiente (OWASP A04:2021)
     * -----------------------------------------------------------------------------
     * No se valida nada de lo que llega en el cuerpo de la petición:
     *  - `cantidad` puede ser negativa (el total del pedido queda negativo),
     *    cero, un número decimal o un texto.
     *  - No hay un máximo de items ni de cantidad (DoS / facturas absurdas).
     *  - `mesa` y `cliente` no se validan ni se acotan en longitud.
     *  - Si el productoId no existe, la excepción sube y se filtra el stack.
     *
     * La corrección es validar TIPO (entero), RANGO (1..N), LONGITUD y FORMATO
     * de cada campo en el servidor, usando listas blancas.
     * -----------------------------------------------------------------------------
     */
    
    /**
     * Crea un pedido a partir de una lista de items { productoId, cantidad }.
     * Total = suma de calcularPrecio(producto) x cantidad
     */
    export async function crear({
      mesa,
      cliente,
      items,
    }: NuevoPedido): Promise<PedidoConItems | null> {
    
      // Genera un error HTTP 400 para las entradas inválidas.
      const errorValidacion = (mensaje: string): ErrorHttp => {
        const error = new Error(mensaje) as ErrorHttp;
        error.status = 400;
        return error;
      };
    
      // Validar los datos generales del pedido.
      if (
        typeof mesa !== 'string' ||
        mesa.trim().length === 0 ||
        mesa.length > 20
      ) {
        throw errorValidacion('La mesa no es válida.');
      }
    
      if (
        typeof cliente !== 'string' ||
        cliente.trim().length === 0 ||
        cliente.length > 100
      ) {
        throw errorValidacion('El nombre del cliente no es válido.');
      }
    
      if (
        !Array.isArray(items) ||
        items.length === 0 ||
        items.length > 20
      ) {
        throw errorValidacion(
          'El pedido debe tener entre 1 y 20 productos.'
        );
      }
    
      // Validar todos los items antes de consultar o modificar la base.
      for (const item of items) {
        if (
          !item ||
          !Number.isSafeInteger(item.productoId) ||
          item.productoId <= 0
        ) {
          throw errorValidacion(
            'El identificador del producto no es válido.'
          );
        }
    
        if (
          !Number.isSafeInteger(item.cantidad) ||
          item.cantidad < 1 ||
          item.cantidad > 100
        ) {
          throw errorValidacion(
            'La cantidad debe ser un entero entre 1 y 100.'
          );
        }
      }
    
      const filas: {
        productoId: number;
        cantidad: number;
        precioUnitario: number;
      }[] = [];
    
      for (const item of items) {
        const producto = await buscarProducto(item.productoId);
    
        if (!producto) {
          throw errorValidacion(
            'El producto solicitado no existe.'
          );
        }
    
        const precioUnitario = calcularPrecio(producto);
    
        filas.push({
          productoId: producto.id,
          cantidad: item.cantidad,
          precioUnitario,
        });
      }
    
      const total = filas.reduce(
        (acc, f) => acc + f.precioUnitario * f.cantidad,
        0
      );
    
      const { rows } = await db.query<Pedido>(
        `INSERT INTO pedidos (mesa, cliente, estado, total)
         VALUES ($1, $2, 'abierto', $3)
         RETURNING *`,
        [mesa, cliente, total]
      );
    
      const pedido = rows[0];
    
      for (const fila of filas) {
        await db.query(
          `INSERT INTO pedido_items
           (pedido_id, producto_id, cantidad, precio_unitario)
           VALUES ($1, $2, $3, $4)`,
          [
            pedido.id,
            fila.productoId,
            fila.cantidad,
            fila.precioUnitario,
          ]
        );
      }
    
      return obtenerConItems(pedido.id);
    }
    
    
    
    /** Busca un producto por id (helper interno). */
    async function buscarProducto(
      productoId: number
    ): Promise<Producto | null> {
      const { rows } = await db.query<Producto>(
        'SELECT * FROM productos WHERE id = $1',
        [productoId]
      );
    
      return rows[0] || null;
    }
    
    /** Lista pedidos (con filtro opcional por mesa). */
    export async function listar(mesa?: string): Promise<Pedido[]> {
      // FALLA: inyección SQL en el filtro de mesa.
      let sql = 'SELECT * FROM pedidos';
      const parametros: string[] = [];
    
      if (mesa) {
        sql += ' WHERE mesa = $1';
        parametros.push(mesa);
      }
    
      sql += ' ORDER BY id DESC';
    
      const { rows } = await db.query<Pedido>(sql, parametros);
      return rows;
    }
    
    /** Devuelve un pedido con sus items. */
    export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
      const { rows: pedidos } = await db.query<Pedido>(
        'SELECT * FROM pedidos WHERE id = $1',
        [id]
      );
      const pedido = pedidos[0];
      if (!pedido) return null;
    
      const { rows: items } = await db.query<PedidoItem>(
        `SELECT pi.*, pr.nombre AS producto_nombre
           FROM pedido_items pi
           JOIN productos pr ON pr.id = pi.producto_id
          WHERE pi.pedido_id = $1`,
        [id]
      );
    
      return { ...pedido, items };
    }
    
    /** Cambia el estado de un pedido. */
    export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
      const { rows } = await db.query<Pedido>(
        'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
        [estado, id]
      );
      return rows[0] || null;
    }
    import { test, before, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';
    
    describe('Pedidos', () => {
      before(async () => {
        await prepararBase();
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
    
        const res = await patchConToken(agente(), `/api/pedidos/${creado.body.id}/estado`, {
          estado: 'preparando',
        });
    
        assert.equal(res.status, 200);
        assert.equal(res.body.estado, 'preparando');
      });
    });
    10:    rol       TEXT NOT NULL DEFAULT 'cliente',
    30:    mesa      TEXT,
    31:    cliente   TEXT,
    32:    estado    TEXT NOT NULL DEFAULT 'abierto',
    39:    pedido_id      INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    40:    producto_id    INTEGER NOT NULL REFERENCES productos(id),
    41:    cantidad       INTEGER NOT NULL,
    53:CREATE INDEX IF NOT EXISTS idx_pedidos_mesa ON pedidos(mesa);
    54:CREATE INDEX IF NOT EXISTS idx_items_pedido ON pedido_items(pedido_id);
    openspec/changes/autorizacion-rol\tasks.md:23:  - `Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE`
    openspec/changes/autorizacion-rol\tasks.md:31:  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false sin sesión`
    openspec/changes/autorizacion-rol\tasks.md:32:  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false con CLIENTE`
    openspec/changes/autorizacion-rol\tasks.md:33:  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve true con BARISTA, MOZO y ADMIN`
    openspec/changes/autorizacion-rol\tasks.md:34:  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol no lanza errores`
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:44:### Requirement: Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:45:El campo `Pedido.cliente` SHALL devolver su valor solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN. Sin sesión, o con otro rol, MUST devolver `null` sin agregar errores, para que `pedido(id)` siga siendo público (dec. 2).
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:76:Las queries `productos`, `producto`, `variedades`, `resenas`, `pedido` y `yo`, y las mutaciones `login`, `logout` y `crearPedido` SHALL ejecutarse sin sesión y sin rol. `yo` MUST devolver `null` sin sesión (dec. 6). En `crearPedido`, `mesaId` y `cliente` son opcionales (dec. 23).
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:78:#### Scenario: CA-10 crearPedido sin sesión, sin mesaId y sin cliente
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:80:- **WHEN** ejecuta `crearPedido` con ítems válidos, sin `mesaId` y sin `cliente`
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:131:### Requirement: Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:132:El campo `Mesa.pedidos` SHALL devolver resultados solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN, también cuando se llega a él desde `pedido(id)`, que es público (dec. 28). Sin sesión: `UNAUTHENTICATED`. Con otro rol: `FORBIDDEN`. En ambos casos no MUST incluirse ningún pedido de la mesa.
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:134:#### Scenario: CA-17 rechaza Mesa.pedidos sin sesión con UNAUTHENTICATED
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:141:#### Scenario: CA-18 rechaza Mesa.pedidos con rol CLIENTE con FORBIDDEN
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:148:#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    openspec/changes/autorizacion-rol\proposal.md:13:  - **`crearPedido`:** pública, sin sesión ni rol. `mesaId` y `cliente` son opcionales (dec. 23); sin `mesaId`, el pedido es para retirar.
    openspec/changes/autorizacion-rol\proposal.md:15:  - **BARISTA, MOZO y ADMIN:** `pedidos`, `Mesa.pedidos` (dec. 28) y el campo `Pedido.cliente` (dec. 2).
    openspec/changes/autorizacion-rol\design.md:34:- `tieneRol(ctx, ...roles)`: devuelve `true` o `false` sin lanzar nada. Sirve para campos que se ocultan sin error, como `Pedido.cliente`, que devuelve `null` sin permiso.
    openspec/changes/autorizacion-rol\design.md:86:- [`Mesa.pedidos` es `[Pedido!]!`: su error sube hasta `Pedido.mesa`, que es nullable, así que `mesa` llega en `null`] → es el comportamiento esperado, y se documenta para que no se lea como un bug.
    ## 1. Preparación
    ## 2. Listado y filtros
    ## 3. Límites
    ## 4. Detalle y precio compartido
    ## 5. Verificación final
    ## Purpose
    ## ADDED Requirements
    ## Why
    ## What Changes
    ## Capabilities
    ## Impact
    ## Context
    ## Goals / Non-Goals
    ## Decisions
    ## Risks / Trade-offs
    ## Migration Plan
    65: * Importa: sobre la versión vulnerable, la batería crea pedidos con total
    198:      `/api/pedidos?mesa=${encodeURIComponent("' OR '1'='1")}`
    200:    const pedidos: Pedido[] = res.body.pedidos || [];
    202:    const otrasMesas = pedidos.filter((p) => !String(p.mesa).includes("' OR '1'='1"));
    206:      `El filtro por mesa devolvió ${pedidos.length} pedidos de otras mesas: el payload sigue inyectando SQL.`
    322:      items: [{ productoId: producto.id, cantidad: 1 }],
    326:    const sinToken = await conSesion(cookies).post('/api/pedidos', cuerpoPedido);
    334:      .post('/api/pedidos', Object.assign({}, cuerpoPedido, { _csrf: info.token }))
    351:    // Los pedidos y la reseña que crean estos tests se borran: sobre la
    357:  test('no se aceptan cantidades negativas', async () => {
    359:    const res = await agente().post('/api/pedidos').send({
    362:      items: [{ productoId: producto.id, cantidad: -5 }],
    368:        `Se creó un pedido con total NEGATIVO (${res.body.total}): la cantidad no se valida en el servidor.`
    371:      const cantidades = items.map((i) => Number(i.cantidad));
    373:        cantidades.every((c) => c > 0),
    374:        `Se guardó una cantidad no positiva (${cantidades.join(', ')}).`
    384:  test('no se aceptan cantidades no numéricas', async () => {
    386:    const res = await agente().post('/api/pedidos').send({
    389:      items: [{ productoId: producto.id, cantidad: 'muchos' }],
    395:        `Se creó un pedido con total inválido (${res.body.total}).`
    400:        `La API respondió ${res.status} (500 = el servidor no validó el tipo de la cantidad).`
    701:    const res = await agente().post('/api/pedidos').send({
    704:      items: [{ productoId: 999999, cantidad: 1 }],
    ✓ • 167ms

## Assistant

El servicio acepta productos inactivos y el catálogo público los oculta. ¿Cómo debe tratarlos crearPedido?
- Rechazar con BAD_USER_INPUT igual que un producto inexistente
- Mantener la aceptación de inactivos

¿Cómo tratamos los renglones que repiten productoId?
- Conservarlos separados como hoy, con máximo 20 por renglón
- Rechazar duplicados con BAD_USER_INPUT
- Agrupar y validar máximo 20 por producto

¿Cómo aplicamos las decisiones 22 y 23 durante la transición de REST a GraphQL?
- Preservar el contrato REST con validación propia y aplicar las nuevas reglas a GraphQL
- Aplicar las nuevas reglas también a REST

Hoy el servicio inserta cabecera e ítems por separado. ¿Incluimos en la especificación la creación atómica ante fallos de escritura?
- Sí, transacción y rollback sin pedidos parciales
- Limitar el alcance a validar todos los ítems antes de escribir

## Assistant

La rama `feat/crear-pedido` ya está activa. La base admite `NULL` en mesa y cliente, pero el servicio exige ambos y acepta cantidades de hasta 100. Te envié cuatro decisiones para revisar antes de crear los archivos, incluida la compatibilidad con REST.

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/specs/autorizacion/spec.md | Select-Object -Skip 68 -First 21; Get-Content -Encoding UTF8 src/routes/pedidos.routes.ts -TotalCount 65; rg -n 'export |pool.connect' src/db.ts; rg -n 'Pedido|mesa|cliente|precio_unitario' src/tipos.ts; rg -n 'BAD_USER_INPUT|INTERNAL_SERVER_ERROR' src/graphql/seguridad.ts; rg -n 'crearPedido|productos|pedido' openspec/changes/servidor-graphql/design.md | Select-Object -First 5
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/specs/autorizacion/spec.md | Select-Object -Skip 68 -First 21; Get-Content -Encoding UTF8 src/routes/pedidos.routes.ts -TotalCount 65; rg -n 'export |pool.connect' src/db.ts; rg -n 'Pedido|mesa|cliente|precio_unitario' src/tipos.ts; rg -n 'BAD_USER_INPUT|INTERNAL_SERVER_ERROR' src/graphql/seguridad.ts; rg -n 'crearPedido|productos|pedido' openspec/changes/servidor-graphql/design.md | Select-Object -First 5
    - **GIVEN** un usuario con sesión y rol ADMIN
    - **AND** existe un pedido con `cliente` cargado
    - **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    - **THEN** `cliente` tiene el valor cargado en el pedido
    - **AND** la respuesta no tiene errores
    
    ### Requirement: Operaciones públicas
    Las queries `productos`, `producto`, `variedades`, `resenas`, `pedido` y `yo`, y las mutaciones `login`, `logout` y `crearPedido` SHALL ejecutarse sin sesión y sin rol. `yo` MUST devolver `null` sin sesión (dec. 6). En `crearPedido`, `mesaId` y `cliente` son opcionales (dec. 23).
    
    #### Scenario: CA-10 crearPedido sin sesión, sin mesaId y sin cliente
    - **GIVEN** un visitante sin sesión
    - **WHEN** ejecuta `crearPedido` con ítems válidos, sin `mesaId` y sin `cliente`
    - **THEN** la respuesta no tiene errores
    - **AND** el pedido creado tiene `mesa` en `null`
    
    #### Scenario: CA-11 yo devuelve null sin sesión
    - **GIVEN** un visitante sin sesión
    - **WHEN** consulta `yo`
    - **THEN** `yo` es `null`
    - **AND** la respuesta no tiene errores
    
    import express from 'express';
    import * as pedidos from '../services/pedidos.service';
    import { proteccionCsrf } from '../middleware/csrf';
    
    const router = express.Router();
    
    router.use(proteccionCsrf);
    
    /**
     * POST /api/pedidos
     * Crea un pedido y devuelve su total calculado.
     *
     * FALLAS:
     *  - CSRF: no hay token anti-CSRF ni verificación de Origin/Referer, y la
     *    cookie de sesión no tiene SameSite. Una página externa puede POSTear
     *    con las cookies de la víctima.
     *  - Validación de entrada débil: no se valida tipo, rango ni longitud de
     *    `cantidad`, `mesa`, `cliente` ni de la lista de items.
     *  - No requiere autenticación ni rol.
     */
    router.post('/', async (req, res, next) => {
      try {
        const { mesa, cliente, items } = req.body || {};
        const pedido = await pedidos.crear({ mesa, cliente, items });
        res.status(201).json(pedido);
      } catch (err) {
        next(err);
      }
    });
    
    /**
     * GET /api/pedidos?mesa=
     * Lista los pedidos de todas las mesas.
     *
     * FALLA — Inyección SQL en el filtro de mesa.
     * FALLA — Autorización: cualquier visitante puede ver los pedidos de TODAS
     * las mesas (los datos de los clientes de los demás).
     */
    router.get('/', async (req, res, next) => {
      try {
        res.json({ pedidos: await pedidos.listar(req.query.mesa as string | undefined) });
      } catch (err) {
        next(err);
      }
    });
    
    /**
     * GET /api/pedidos/:id
     * FALLA — IDOR: no se verifica que el pedido pertenezca al usuario que pregunta.
     */
    router.get('/:id', async (req, res, next) => {
      try {
        const id = Number(req.params.id);
    
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({
            error: 'El ID debe ser un entero positivo.',
          });
        }
    
        const pedido = await pedidos.obtenerConItems(id);
        if (!pedido) {
          return res.status(404).json({ error: 'Pedido no encontrado.' });
        }
        res.json(pedido);
    4:export const pool = new Pool({
    26:export async function query<T extends QueryResultRow = any>(
    8: * llega en `req.body`, `req.query` o `req.params` viene del cliente y en
    17:export type Rol = 'admin' | 'barista' | 'mozo' | 'cliente';
    67:export interface Pedido {
    69:  mesa: string | null;
    70:  cliente: string | null;
    77:export interface PedidoItem {
    82:  precio_unitario: Numerico;
    86:export interface PedidoConItems extends Pedido {
    87:  items: PedidoItem[];
    17:  BAD_USER_INPUT: 'Los datos enviados no son válidos.',
    20:  INTERNAL_SERVER_ERROR: 'Error interno.',
    23:/** Códigos que se le pueden mostrar al cliente (todos menos INTERNAL_SERVER_ERROR). */
    24:type CodigoEsperado = 'UNAUTHENTICATED' | 'FORBIDDEN' | 'BAD_USER_INPUT' | 'NOT_FOUND' | 'TOO_MANY_REQUESTS';
    29:  'BAD_USER_INPUT',
    112: * - GRAPHQL_VALIDATION_FAILED se convierte en BAD_USER_INPUT.
    114: * - Cualquier otro error se convierte en INTERNAL_SERVER_ERROR; el detalle
    121:    return errorConMensajeFijo('BAD_USER_INPUT');
    129:  return errorConMensajeFijo('INTERNAL_SERVER_ERROR');
    ✗ (1) • 162ms

## Assistant

Revisé la rama `feat/crear-pedido`, las instrucciones del proyecto, el esquema, el servicio de pedidos, los tests y los cambios de referencia.

Encontré cuatro decisiones pendientes que afectan los criterios de aceptación.

| Decisión | Propuesta |
|---|---|
| Productos inactivos | Rechazarlos con `BAD_USER_INPUT`. |
| Productos repetidos | Conservar renglones separados, con máximo 20 unidades por renglón. |
| Compatibilidad REST | Preservar transitoriamente su contrato y aplicar las nuevas reglas a GraphQL. |
| Atomicidad | Incorporar una transacción con rollback para evitar pedidos parciales. |

También confirmé que `autorizacion-rol` ya contempla la creación pública sin mesa ni cliente y que ambas columnas admiten `NULL`.

**Quedo pendiente de tu aprobación de estas cuatro decisiones** antes de generar los artefactos, conforme a tu instrucción de consultar las ambigüedades.

Todavía no creé archivos ni ejecuté la validación. No modifiqué código, tests, dependencias ni otros changes.

## User

Apruebo las cuatro propuestas.

- Rechazar productos inactivos con BAD_USER_INPUT.
- Conservar los renglones repetidos, aplicando los límites por ítem.
- Preservar transitoriamente el contrato REST y aplicar las nuevas reglas a GraphQL.
- Crear el pedido y sus ítems dentro de una transacción, con rollback ante fallos de escritura.

Documentá estas decisiones en design.md para su revisión en el PR e incorporá los criterios de aceptación y las tareas correspondientes.

Continuá con la creación del change crear-pedido.

Validá con openspec validate crear-pedido --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no modifiques decisiones.md ni hagas commits.

## Assistant

Voy a continuar con `openspec-propose` en `feat/crear-pedido`. Documentaré las cuatro decisiones aprobadas en `design.md` y las vincularé con criterios y tareas RED/GREEN. Al final validaré el cambio y revisaré el estado de Git.

## Activity

    $ if((git branch --show-current) -ne 'feat/crear-pedido'){throw 'Rama distinta'}; git status -sb; openspec new change crear-pedido; if($LASTEXITCODE -ne 0){exit 1}; openspec status --change crear-pedido --json; (openspec instructions proposal --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ if((git branch --show-current) -ne 'feat/crear-pedido'){throw 'Rama distinta'}; git status -sb; openspec new change crear-pedido; if($LASTEXITCODE -ne 0){exit 1}; openspec status --change crear-pedido --json; (openspec instructions proposal --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json
    ## feat/crear-pedido
    - Creating change 'crear-pedido' with schema 'spec-driven'...
    Created change 'crear-pedido' at openspec\changes\crear-pedido/
    Schema: spec-driven
    Next: openspec status --change crear-pedido
    {
      "changeName": "crear-pedido",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "changesDir": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\proposal.md",
          "existingOutputPaths": []
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\specs\\**\\*.md",
          "existingOutputPaths": []
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\design.md",
          "existingOutputPaths": []
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\tasks.md",
          "existingOutputPaths": []
        }
      },
      "isPlanningComplete": false,
      "isComplete": false,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "Run openspec instructions proposal --change \"crear-pedido\" --json before writing that artifact."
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
          "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4"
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
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    {
        "outputPath":  "proposal.md",
        "rules":  null,
        "template":  "# Proposal\n\n## Why\n\n\u003c!-- Explain the motivation for this change. What problem does this solve? Why now? --\u003e\n\n## What Changes\n\n\u003c!-- Describe what will change. Be specific about new capabilities, modifications, or removals. --\u003e\n\n## Capabilities\n\n### New Capabilities\n\u003c!-- Capabilities being introduced. Name each capability for a cohesive system\n     behavior that can own related requirements as the system evolves. Do not name\n     implementation tasks or proposal sections. Avoid broad catch-all names. Use\n     kebab-case for path segments you introduce (e.g., user-auth or identity/user-auth)\n     that follow the project\u0027s existing spec organization. Each creates\n     specs/\u003ccapability-path\u003e/spec.md. --\u003e\n- `\u003ccapability-path\u003e`: \u003cbrief description of what this capability covers\u003e\n\n### Modified Capabilities\n\u003c!-- Existing capabilities whose REQUIREMENTS are changing (not just implementation).\n     Only list here if spec-level behavior changes. Each needs a delta spec file.\n     Use the exact existing path under openspec/specs/. Leave empty if no requirement\n     changes. A change with no capabilities at all (pure refactor, tooling, docs)\n     must set `skip_specs: true` in its .openspec.yaml - openspec validate rejects\n     a zero-delta change without that marker. Do not invent a requirement just to\n     satisfy validation. --\u003e\n- `\u003cexisting-capability-path\u003e`: \u003cwhat requirement is changing\u003e\n\n## Impact\n\n\u003c!-- Affected code, APIs, dependencies, systems --\u003e\n"
    }
    ✓ • 2.90s

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'proposal.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Proposal
        
        ## Why
        
        La funcionalidad 4 permite pedir desde el menú sin iniciar sesión, tanto para una mesa como para retirar. El servicio actual exige mesa y cliente y puede dejar pedidos incompletos si falla una escritura.
        
        ## What Changes
        
        - Exponer `crearPedido` con mesa y cliente opcionales y validar la entrada con Zod.
        - Admitir entre 1 y 20 renglones y entre 1 y 20 unidades por renglón, incluso si se repite un producto.
        - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
        - Calcular los importes con `calcularPrecio` y guardar el pedido completo en una transacción con estado inicial `PENDIENTE` en GraphQL.
        - Mantener el contrato REST hasta completar la migración general.
        
        ## Capabilities
        
        ### New Capabilities
        
        - `crear-pedido` cubre la creación pública, la validación, los importes y la persistencia atómica del pedido.
        
        ### Modified Capabilities
        
        Ninguna. Se respeta el acceso público definido en CA-10 de `autorizacion-rol`.
        
        ## Impact
        
        La implementación futura afectará a los resolvers de mutación y campos del pedido, al servicio de pedidos y a las pruebas. Requiere el servidor GraphQL, tipos generados, Zod y PostgreSQL. Se mantienen el SDL, las tablas y el frontend.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions specs --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json; (openspec instructions design --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 (Join-Path $root 'proposal.md')
        Get-ChildItem -Force $root -Recurse -Attributes ReparsePoint; Get-Content -Encoding UTF8 src/graphql/schema.graphql | Select-String 'type ItemPedido |type Mesa |type Pedido |input ItemPedidoInput |input NuevoPedidoInput |crearPedido' -Context 0,7
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'proposal.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Proposal
        
        ## Why
        
        La funcionalidad 4 permite pedir desde el menú sin iniciar sesión, tanto para una mesa como para retirar. El servicio actual exige mesa y cliente y puede dejar pedidos incompletos si falla una escritura.
        
        ## What Changes
        
        - Exponer `crearPedido` con mesa y cliente opcionales y validar la entrada con Zod.
        - Admitir entre 1 y 20 renglones y entre 1 y 20 unidades por renglón, incluso si se repite un producto.
        - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
        - Calcular los importes con `calcularPrecio` y guardar el pedido completo en una transacción con estado inicial `PENDIENTE` en GraphQL.
        - Mantener el contrato REST hasta completar la migración general.
        
        ## Capabilities
        
        ### New Capabilities
        
        - `crear-pedido` cubre la creación pública, la validación, los importes y la persistencia atómica del pedido.
        
        ### Modified Capabilities
        
        Ninguna. Se respeta el acceso público definido en CA-10 de `autorizacion-rol`.
        
        ## Impact
        
        La implementación futura afectará a los resolvers de mutación y campos del pedido, al servicio de pedidos y a las pruebas. Requiere el servidor GraphQL, tipos generados, Zod y PostgreSQL. Se mantienen el SDL, las tablas y el frontend.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions specs --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json; (openspec instructions design --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 (Join-Path $root 'proposal.md')
        Get-ChildItem -Force $root -Recurse -Attributes ReparsePoint; Get-Content -Encoding UTF8 src/graphql/schema.graphql | Select-String 'type ItemPedido |type Mesa |type Pedido |input ItemPedidoInput |input NuevoPedidoInput |crearPedido' -Context 0,7
    
    id       status
    --       ------
    proposal done
    specs    ready
    design   ready
    tasks    blocked
    
    
    {
        "outputPath":  "specs/**/*.md",
        "rules":  [
                      "Cada requisito tiene al menos un escenario con el encabezado \"#### Scenario: CA-N ...\".",
                      "Los escenarios usan GIVEN, WHEN y THEN.",
                      "Los errores esperados indican su extensions.code."
                  ],
        "template":  "# Spec Delta\n\n## Purpose\n\u003c!-- New capabilities only: one or two sentences (50+ characters) on what this capability is for. Delete this section for an existing capability. --\u003e\n\n## ADDED Requirements\n\n### Requirement: \u003c!-- requirement name --\u003e\n\u003c!-- requirement text --\u003e\n\n#### Scenario: \u003c!-- scenario name --\u003e\n- **WHEN** \u003c!-- condition --\u003e\n- **THEN** \u003c!-- expected outcome --\u003e\n"
    }
    {
        "outputPath":  "design.md",
        "rules":  null,
        "template":  "# Design\n\n## Context\n\n\u003c!-- Current state and constraints that shape the approach. See proposal.md for motivation - don\u0027t restate it --\u003e\n\n## Goals / Non-Goals\n\n**Goals:**\n\u003c!-- What this design aims to achieve --\u003e\n\n**Non-Goals:**\n\u003c!-- What is explicitly out of scope --\u003e\n\n## Decisions\n\n\u003c!-- Key design decisions with rationale and alternatives considered --\u003e\n\n## Risks / Trade-offs\n\n\u003c!-- Known risks and trade-offs --\u003e\n"
    }
    # Proposal
    
    ## Why
    
    La funcionalidad 4 permite pedir desde el menú sin iniciar sesión, tanto para una mesa como para retirar. El servicio actual exige mesa y cliente y puede dejar pedidos incompletos si falla una escritura.
    
    ## What Changes
    
    - Exponer `crearPedido` con mesa y cliente opcionales y validar la entrada con Zod.
    - Admitir entre 1 y 20 renglones y entre 1 y 20 unidades por renglón, incluso si se repite un producto.
    - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    - Calcular los importes con `calcularPrecio` y guardar el pedido completo en una transacción con estado inicial `PENDIENTE` en GraphQL.
    - Mantener el contrato REST hasta completar la migración general.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `crear-pedido` cubre la creación pública, la validación, los importes y la persistencia atómica del pedido.
    
    ### Modified Capabilities
    
    Ninguna. Se respeta el acceso público definido en CA-10 de `autorizacion-rol`.
    
    ## Impact
    
    La implementación futura afectará a los resolvers de mutación y campos del pedido, al servicio de pedidos y a las pruebas. Requiere el servidor GraphQL, tipos generados, Zod y PostgreSQL. Se mantienen el SDL, las tablas y el frontend.
    
    
    > type ItemPedido {
        producto: Producto!
        cantidad: Int!
        subtotal: Int!
      }
    
    > type Mesa {
        numero: Int!
        pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
      }
    
    > type Pedido {
        id: ID!
        mesa: Mesa                      # null = para retirar en la barra
        cliente: String                 # solo BARISTA, MOZO, ADMIN
        estado: EstadoPedido!
        items: [ItemPedido!]!
        total: Int!
        creadoEn: String!
    > input ItemPedidoInput {
        productoId: ID!
        cantidad: Int!                  # entero entre 1 y 20
      }
    
    > input NuevoPedidoInput {
        mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
        cliente: String                 # 1 a 100 caracteres
        items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
      }
    
      input NuevoProductoInput {
        tipo: TipoProducto!
    >   crearPedido(input: NuevoPedidoInput!): Pedido!
        cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!   # BARISTA, ADMIN
    
        # Reseñas
        crearResena(texto: String!, puntaje: Int!): Resena!              # sesión obligatoria
        eliminarResena(id: ID!): Boolean!                                # ADMIN
    
        # Productos (ADMIN)
    
    
    ✓ • 2.76s

## Assistant

Creé `proposal.md`. En el diseño voy a distinguir la creación pública del pedido de los permisos para leer `Pedido.cliente` y `Mesa.pedidos`, que siguen sujetos a `autorizacion-rol`.

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'design.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Design
        
        ## Context
        
        `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
        
        ## Goals / Non-Goals
        
        Resolver la creación pública con el SDL vigente. Mantener la lógica de negocio en el servicio y las reglas de acceso en los campos sensibles. Quedan fuera los listados, la implementación de nuevas consultas, los cambios de estado, el stock y las modificaciones del frontend.
        
        ### Fragmento SDL vigente
        
        Extracto de `src/graphql/schema.graphql`. Se muestra únicamente el campo pertinente de Mutation. Producto se referencia desde el esquema existente.
        
        ```graphql
        input ItemPedidoInput {
          productoId: ID!
          cantidad: Int!                  # entero entre 1 y 20
        }
        
        input NuevoPedidoInput {
          mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
          cliente: String                 # 1 a 100 caracteres
          items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
        }
        
        enum EstadoPedido {
          PENDIENTE
          EN_PREPARACION
          LISTO
          ENTREGADO
          CANCELADO
        }
        
        type Pedido {
          id: ID!
          mesa: Mesa                      # null = para retirar en la barra
          cliente: String                 # solo BARISTA, MOZO, ADMIN
          estado: EstadoPedido!
          items: [ItemPedido!]!
          total: Int!
          creadoEn: String!
        }
        
        type ItemPedido {
          producto: Producto!
          cantidad: Int!
          subtotal: Int!
        }
        
        type Mesa {
          numero: Int!
          pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
        }
        
        type Mutation {
          crearPedido(input: NuevoPedidoInput!): Pedido!
        }
        ```
        
        ## Decisions
        
        Las decisiones 1 a 4 fueron acordadas para este cambio y se documentan para su revisión en el PR.
        
        ### 1. Productos activos (CA-16 y CA-17)
        
        Consultar en bloque los identificadores distintos mediante SQL parametrizado con la condición de activo. Si falta alguno, rechazar todo el pedido. Dar la misma respuesta para ausentes e inactivos evita aceptar productos retirados del menú.
        
        ### 2. Renglones repetidos (CA-18)
        
        Conservar cada posición de la entrada y validar la cantidad por separado. La deduplicación solo optimiza la lectura de productos. Agrupar al persistir alteraría el número de ítems y podría sumar más de 20 unidades en un renglón.
        
        ### 3. Compatibilidad REST transitoria (CA-19 y CA-20)
        
        Hasta completar la migración general, conservar la entrada REST de `pedidos.crear`, sus errores HTTP, sus controles CSRF y sus límites. Separar las validaciones por canal y compartir el cálculo y la persistencia. La vía GraphQL exige productos activos y cantidades de 1 a 20. Nunca elegir la política mediante un campo controlado por el cliente. Aplicar globalmente las nuevas reglas rompería el contrato anterior.
        
        ### 4. Persistencia atómica (CA-21 y CA-22)
        
        Usar un único cliente de `db.pool` para BEGIN, lectura de productos, inserción de cabecera e ítems y COMMIT. Preparar la respuesta con las filas devueltas y los productos ya leídos. Evitar que una lectura en otra conexión intente ver datos sin confirmar. Ante un error antes de confirmar, ejecutar ROLLBACK y liberar el cliente en todos los caminos. Validar antes de escribir por sí solo no cubre un fallo en la segunda inserción.
        
        ### 5. Validación y errores
        
        GraphQL valida la estructura y los escalares antes del resolver. Validar con Zod en la mutación, con tipos generados y sin `any`. Admitir omisión o null para ambos campos opcionales. Mesa entera de 1 a 20 según constante, sin buscar una tabla de mesas. Guardar el número como texto y devolverlo como `Mesa.numero`. Sin mesa, guardar NULL para retiro. Para cliente presente conservar el límite de 1 a 100 caracteres y rechazar contenido solo en blanco.
        
        Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Convertir el ID recibido a entero positivo representable por la columna antes de consultar. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.
        
        Traducir errores de validación y referencias inválidas a `BAD_USER_INPUT` con «Los datos enviados no son válidos.». Usar el formateador común para errores previos al resolver y fallos inesperados (decisiones 30, 31 y 34). Una falla inesperada de escritura devuelve `INTERNAL_SERVER_ERROR` con «Error interno.». Nunca exponer SQL, trazas, datos de entrada ni detalles de Zod.
        
        ### 6. Respuesta y permisos
        
        Cada precio unitario sale de `calcularPrecio(producto)`. Guardarlo en pedido_items, multiplicarlo por cantidad y sumar subtotales en pesos. Mapear abierto a PENDIENTE (decisión 14). Devolver ID y fecha de la fila creada. Resolver los productos desde la lectura en bloque, sin consultas por renglón.
        
        Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
        
        ## Risks / Trade-offs
        
        - Servidor, Zod o tipos ausentes → verificar antes del ciclo RED. Un error de infraestructura no demuestra el fallo de un criterio.
        - Transacciones con conexiones diferentes → verificar desde otra conexión que un fallo tardío no deja filas. Usar datos aislados y retirar la simulación del fallo.
        - Diferencias entre REST y GraphQL → cubrir ambos contratos mientras convivan.
        
        ## Migration Plan
        
        No se requieren cambios de tablas. Integrar la mutación después de aprobar el cambio y disponer de las dependencias. Para revertir, retirar el registro de la mutación y restaurar el servicio anterior preservando los pedidos confirmados.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        Get-Content -Raw -Encoding UTF8 (Join-Path $root 'proposal.md')
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'design.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Design
        
        ## Context
        
        `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
        
        ## Goals / Non-Goals
        
        Resolver la creación pública con el SDL vigente. Mantener la lógica de negocio en el servicio y las reglas de acceso en los campos sensibles. Quedan fuera los listados, la implementación de nuevas consultas, los cambios de estado, el stock y las modificaciones del frontend.
        
        ### Fragmento SDL vigente
        
        Extracto de `src/graphql/schema.graphql`. Se muestra únicamente el campo pertinente de Mutation. Producto se referencia desde el esquema existente.
        
        ```graphql
        input ItemPedidoInput {
          productoId: ID!
          cantidad: Int!                  # entero entre 1 y 20
        }
        
        input NuevoPedidoInput {
          mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
          cliente: String                 # 1 a 100 caracteres
          items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
        }
        
        enum EstadoPedido {
          PENDIENTE
          EN_PREPARACION
          LISTO
          ENTREGADO
          CANCELADO
        }
        
        type Pedido {
          id: ID!
          mesa: Mesa                      # null = para retirar en la barra
          cliente: String                 # solo BARISTA, MOZO, ADMIN
          estado: EstadoPedido!
          items: [ItemPedido!]!
          total: Int!
          creadoEn: String!
        }
        
        type ItemPedido {
          producto: Producto!
          cantidad: Int!
          subtotal: Int!
        }
        
        type Mesa {
          numero: Int!
          pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
        }
        
        type Mutation {
          crearPedido(input: NuevoPedidoInput!): Pedido!
        }
        ```
        
        ## Decisions
        
        Las decisiones 1 a 4 fueron acordadas para este cambio y se documentan para su revisión en el PR.
        
        ### 1. Productos activos (CA-16 y CA-17)
        
        Consultar en bloque los identificadores distintos mediante SQL parametrizado con la condición de activo. Si falta alguno, rechazar todo el pedido. Dar la misma respuesta para ausentes e inactivos evita aceptar productos retirados del menú.
        
        ### 2. Renglones repetidos (CA-18)
        
        Conservar cada posición de la entrada y validar la cantidad por separado. La deduplicación solo optimiza la lectura de productos. Agrupar al persistir alteraría el número de ítems y podría sumar más de 20 unidades en un renglón.
        
        ### 3. Compatibilidad REST transitoria (CA-19 y CA-20)
        
        Hasta completar la migración general, conservar la entrada REST de `pedidos.crear`, sus errores HTTP, sus controles CSRF y sus límites. Separar las validaciones por canal y compartir el cálculo y la persistencia. La vía GraphQL exige productos activos y cantidades de 1 a 20. Nunca elegir la política mediante un campo controlado por el cliente. Aplicar globalmente las nuevas reglas rompería el contrato anterior.
        
        ### 4. Persistencia atómica (CA-21 y CA-22)
        
        Usar un único cliente de `db.pool` para BEGIN, lectura de productos, inserción de cabecera e ítems y COMMIT. Preparar la respuesta con las filas devueltas y los productos ya leídos. Evitar que una lectura en otra conexión intente ver datos sin confirmar. Ante un error antes de confirmar, ejecutar ROLLBACK y liberar el cliente en todos los caminos. Validar antes de escribir por sí solo no cubre un fallo en la segunda inserción.
        
        ### 5. Validación y errores
        
        GraphQL valida la estructura y los escalares antes del resolver. Validar con Zod en la mutación, con tipos generados y sin `any`. Admitir omisión o null para ambos campos opcionales. Mesa entera de 1 a 20 según constante, sin buscar una tabla de mesas. Guardar el número como texto y devolverlo como `Mesa.numero`. Sin mesa, guardar NULL para retiro. Para cliente presente conservar el límite de 1 a 100 caracteres y rechazar contenido solo en blanco.
        
        Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Convertir el ID recibido a entero positivo representable por la columna antes de consultar. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.
        
        Traducir errores de validación y referencias inválidas a `BAD_USER_INPUT` con «Los datos enviados no son válidos.». Usar el formateador común para errores previos al resolver y fallos inesperados (decisiones 30, 31 y 34). Una falla inesperada de escritura devuelve `INTERNAL_SERVER_ERROR` con «Error interno.». Nunca exponer SQL, trazas, datos de entrada ni detalles de Zod.
        
        ### 6. Respuesta y permisos
        
        Cada precio unitario sale de `calcularPrecio(producto)`. Guardarlo en pedido_items, multiplicarlo por cantidad y sumar subtotales en pesos. Mapear abierto a PENDIENTE (decisión 14). Devolver ID y fecha de la fila creada. Resolver los productos desde la lectura en bloque, sin consultas por renglón.
        
        Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
        
        ## Risks / Trade-offs
        
        - Servidor, Zod o tipos ausentes → verificar antes del ciclo RED. Un error de infraestructura no demuestra el fallo de un criterio.
        - Transacciones con conexiones diferentes → verificar desde otra conexión que un fallo tardío no deja filas. Usar datos aislados y retirar la simulación del fallo.
        - Diferencias entre REST y GraphQL → cubrir ambos contratos mientras convivan.
        
        ## Migration Plan
        
        No se requieren cambios de tablas. Integrar la mutación después de aprobar el cambio y disponer de las dependencias. Para revertir, retirar el registro de la mutación y restaurar el servicio anterior preservando los pedidos confirmados.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        Get-Content -Raw -Encoding UTF8 (Join-Path $root 'proposal.md')
    
    id       status
    --       ------
    proposal done
    specs    ready
    design   done
    tasks    blocked
    
    
    # Proposal
    
    ## Why
    
    La funcionalidad 4 permite pedir desde el menú sin iniciar sesión, tanto para una mesa como para retirar. El servicio actual exige mesa y cliente y puede dejar pedidos incompletos si falla una escritura.
    
    ## What Changes
    
    - Exponer `crearPedido` con mesa y cliente opcionales y validar la entrada con Zod.
    - Admitir entre 1 y 20 renglones y entre 1 y 20 unidades por renglón, incluso si se repite un producto.
    - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    - Calcular los importes con `calcularPrecio` y guardar el pedido completo en una transacción con estado inicial `PENDIENTE` en GraphQL.
    - Mantener el contrato REST hasta completar la migración general.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `crear-pedido` cubre la creación pública, la validación, los importes y la persistencia atómica del pedido.
    
    ### Modified Capabilities
    
    Ninguna. Se respeta el acceso público definido en CA-10 de `autorizacion-rol`.
    
    ## Impact
    
    La implementación futura afectará a los resolvers de mutación y campos del pedido, al servicio de pedidos y a las pruebas. Requiere el servidor GraphQL, tipos generados, Zod y PostgreSQL. Se mantienen el SDL, las tablas y el frontend.
    
    ✓ • 988ms

## Assistant

Creé `design.md` con el fragmento SDL y las cuatro decisiones para el PR. La especificación distinguirá los errores de entrada de un fallo inesperado de escritura y exigirá comprobar que el rollback no deje filas parciales.

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'specs/crear-pedido/spec.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Spec Delta
        
        ## Purpose
        
        Permitir a cualquier visitante crear un pedido para una mesa o para retirar, con importes calculados por el servidor y persistencia completa.
        
        ## ADDED Requirements
        
        ### Requirement: Creación pública
        
        El sistema SHALL permitir crearPedido sin exigir sesión ni rol, con mesa y cliente opcionales.
        
        #### Scenario: CA-1 retiro sin sesión
        
        - **GIVEN** un visitante y un producto activo
        - **WHEN** envía solo un ítem de cantidad 1
        - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
        
        #### Scenario: CA-2 mesa sin cliente
        
        - **GIVEN** un pedido válido
        - **WHEN** se indica mesaId 1 sin cliente
        - **THEN** mesa.numero es 1, se guarda la mesa como texto y cliente queda en NULL.
        
        #### Scenario: CA-3 cliente sin mesa
        
        - **GIVEN** una sesión ADMIN y un nombre de 100 caracteres
        - **WHEN** envía ese cliente sin mesa con un ítem válido
        - **THEN** el pedido se crea con mesa null y devuelve el nombre completo.
        
        #### Scenario: CA-4 opcionales nulos
        
        - **GIVEN** un pedido válido sin sesión
        - **WHEN** se envían mesaId y cliente explícitamente null
        - **THEN** se crea un pedido para retirar sin cliente ni errores.
        
        #### Scenario: CA-5 límite superior de mesa y privacidad
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** envía mesaId 20 y cliente Ana y solicita ambos campos
        - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
        
        ### Requirement: Validación de la entrada
        
        El sistema SHALL validar con Zod los datos que llegan al resolver y rechazar entradas inválidas sin crear pedidos.
        
        #### Scenario: CA-6 veinte ítems y cantidades máximas
        
        - **GIVEN** 20 productos activos
        - **WHEN** se envían 20 renglones con cantidad 20 cada uno
        - **THEN** se crean 20 renglones con 20 unidades cada uno.
        
        #### Scenario: CA-7 lista vacía
        
        - **GIVEN** un visitante
        - **WHEN** se envía items vacío
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-8 exceso de renglones
        
        - **GIVEN** 21 renglones válidos
        - **WHEN** se envían juntos
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-9 cantidad inferior al mínimo
        
        - **GIVEN** un producto activo
        - **WHEN** se envía cantidad 0 o negativa
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-10 cantidad superior al máximo
        
        - **GIVEN** un producto activo
        - **WHEN** se envía cantidad 21
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-11 cantidad no entera
        
        - **GIVEN** una operación con variables
        - **WHEN** se envía cantidad 1.5 o la cadena "2" en el lugar de un Int
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-12 mesa inexistente
        
        - **GIVEN** un pedido válido en los demás campos
        - **WHEN** se indica mesaId 0 o 21
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-13 cliente vacío
        
        - **GIVEN** un pedido válido en los demás campos
        - **WHEN** se envía cliente vacío o compuesto solo por espacios
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-14 cliente demasiado largo
        
        - **GIVEN** un pedido válido en los demás campos
        - **WHEN** se envía un cliente de 101 caracteres
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-15 identificador inválido
        
        - **GIVEN** un ítem de cantidad 1
        - **WHEN** se envía productoId "abc", "0" o "-1"
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        ### Requirement: Disponibilidad y renglones
        
        El sistema SHALL aceptar solo productos activos y conservar los renglones repetidos, con cantidades independientes.
        
        #### Scenario: CA-16 producto inexistente
        
        - **GIVEN** un renglón válido y otro con un ID ausente
        - **WHEN** se solicita el pedido completo
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-17 producto inactivo
        
        - **GIVEN** un producto retirado del catálogo
        - **WHEN** se solicita una unidad de ese producto
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-18 producto repetido
        
        - **GIVEN** un muffin activo de 2500 pesos
        - **WHEN** se envían dos renglones del mismo ID con cantidades 20 y 1
        - **THEN** se guardan y devuelven dos renglones con esas cantidades, subtotales 50000 y 2500 y total 52500.
        
        ### Requirement: Compatibilidad REST transitoria
        
        El sistema SHALL preservar el contrato de POST /api/pedidos hasta completar la migración general.
        
        #### Scenario: CA-19 límite previo de REST
        
        - **GIVEN** una petición REST válida con mesa y cliente
        - **WHEN** se solicitan 100 unidades de un producto activo
        - **THEN** REST devuelve HTTP 201 y conserva la cantidad y el total calculado.
        
        #### Scenario: CA-20 obligatoriedad previa de REST
        
        - **GIVEN** una petición REST con ítems válidos
        - **WHEN** se omite mesa o se omite cliente
        - **THEN** REST devuelve HTTP 400 sin crear filas y mantiene su formato de error HTTP.
        
        ### Requirement: Cálculo y persistencia atómica
        
        El sistema SHALL usar calcularPrecio y confirmar la cabecera y sus ítems en una única transacción o revertir todas las escrituras.
        
        #### Scenario: CA-21 confirmación e importes
        
        - **GIVEN** Espresso Pocillo Brasil a 5020 pesos y muffin a 2500
        - **WHEN** se piden dos cafés y un muffin
        - **THEN** los subtotales son 10040 y 2500 y el total es 12540. Otra conexión ve una cabecera y dos ítems asociados con precios unitarios 5020 y 2500.
        
        #### Scenario: CA-22 rollback ante fallo de escritura
        
        - **GIVEN** dos renglones válidos y un fallo inesperado simulado al insertar el segundo
        - **WHEN** se ejecuta crearPedido
        - **THEN** se revierte la transacción, otra conexión no encuentra cabecera ni ítems nuevos y se recibe extensions.code = INTERNAL_SERVER_ERROR con «Error interno.» sin SQL ni trazas.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions tasks --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 (Join-Path $root 'design.md'); Get-Content -Raw -Encoding UTF8 (Join-Path $root 'specs/crear-pedido/spec.md')
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'specs/crear-pedido/spec.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Spec Delta
        
        ## Purpose
        
        Permitir a cualquier visitante crear un pedido para una mesa o para retirar, con importes calculados por el servidor y persistencia completa.
        
        ## ADDED Requirements
        
        ### Requirement: Creación pública
        
        El sistema SHALL permitir crearPedido sin exigir sesión ni rol, con mesa y cliente opcionales.
        
        #### Scenario: CA-1 retiro sin sesión
        
        - **GIVEN** un visitante y un producto activo
        - **WHEN** envía solo un ítem de cantidad 1
        - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
        
        #### Scenario: CA-2 mesa sin cliente
        
        - **GIVEN** un pedido válido
        - **WHEN** se indica mesaId 1 sin cliente
        - **THEN** mesa.numero es 1, se guarda la mesa como texto y cliente queda en NULL.
        
        #### Scenario: CA-3 cliente sin mesa
        
        - **GIVEN** una sesión ADMIN y un nombre de 100 caracteres
        - **WHEN** envía ese cliente sin mesa con un ítem válido
        - **THEN** el pedido se crea con mesa null y devuelve el nombre completo.
        
        #### Scenario: CA-4 opcionales nulos
        
        - **GIVEN** un pedido válido sin sesión
        - **WHEN** se envían mesaId y cliente explícitamente null
        - **THEN** se crea un pedido para retirar sin cliente ni errores.
        
        #### Scenario: CA-5 límite superior de mesa y privacidad
        
        - **GIVEN** un visitante sin sesión
        - **WHEN** envía mesaId 20 y cliente Ana y solicita ambos campos
        - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
        
        ### Requirement: Validación de la entrada
        
        El sistema SHALL validar con Zod los datos que llegan al resolver y rechazar entradas inválidas sin crear pedidos.
        
        #### Scenario: CA-6 veinte ítems y cantidades máximas
        
        - **GIVEN** 20 productos activos
        - **WHEN** se envían 20 renglones con cantidad 20 cada uno
        - **THEN** se crean 20 renglones con 20 unidades cada uno.
        
        #### Scenario: CA-7 lista vacía
        
        - **GIVEN** un visitante
        - **WHEN** se envía items vacío
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-8 exceso de renglones
        
        - **GIVEN** 21 renglones válidos
        - **WHEN** se envían juntos
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-9 cantidad inferior al mínimo
        
        - **GIVEN** un producto activo
        - **WHEN** se envía cantidad 0 o negativa
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-10 cantidad superior al máximo
        
        - **GIVEN** un producto activo
        - **WHEN** se envía cantidad 21
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-11 cantidad no entera
        
        - **GIVEN** una operación con variables
        - **WHEN** se envía cantidad 1.5 o la cadena "2" en el lugar de un Int
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-12 mesa inexistente
        
        - **GIVEN** un pedido válido en los demás campos
        - **WHEN** se indica mesaId 0 o 21
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-13 cliente vacío
        
        - **GIVEN** un pedido válido en los demás campos
        - **WHEN** se envía cliente vacío o compuesto solo por espacios
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-14 cliente demasiado largo
        
        - **GIVEN** un pedido válido en los demás campos
        - **WHEN** se envía un cliente de 101 caracteres
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-15 identificador inválido
        
        - **GIVEN** un ítem de cantidad 1
        - **WHEN** se envía productoId "abc", "0" o "-1"
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        ### Requirement: Disponibilidad y renglones
        
        El sistema SHALL aceptar solo productos activos y conservar los renglones repetidos, con cantidades independientes.
        
        #### Scenario: CA-16 producto inexistente
        
        - **GIVEN** un renglón válido y otro con un ID ausente
        - **WHEN** se solicita el pedido completo
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-17 producto inactivo
        
        - **GIVEN** un producto retirado del catálogo
        - **WHEN** se solicita una unidad de ese producto
        - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
        
        #### Scenario: CA-18 producto repetido
        
        - **GIVEN** un muffin activo de 2500 pesos
        - **WHEN** se envían dos renglones del mismo ID con cantidades 20 y 1
        - **THEN** se guardan y devuelven dos renglones con esas cantidades, subtotales 50000 y 2500 y total 52500.
        
        ### Requirement: Compatibilidad REST transitoria
        
        El sistema SHALL preservar el contrato de POST /api/pedidos hasta completar la migración general.
        
        #### Scenario: CA-19 límite previo de REST
        
        - **GIVEN** una petición REST válida con mesa y cliente
        - **WHEN** se solicitan 100 unidades de un producto activo
        - **THEN** REST devuelve HTTP 201 y conserva la cantidad y el total calculado.
        
        #### Scenario: CA-20 obligatoriedad previa de REST
        
        - **GIVEN** una petición REST con ítems válidos
        - **WHEN** se omite mesa o se omite cliente
        - **THEN** REST devuelve HTTP 400 sin crear filas y mantiene su formato de error HTTP.
        
        ### Requirement: Cálculo y persistencia atómica
        
        El sistema SHALL usar calcularPrecio y confirmar la cabecera y sus ítems en una única transacción o revertir todas las escrituras.
        
        #### Scenario: CA-21 confirmación e importes
        
        - **GIVEN** Espresso Pocillo Brasil a 5020 pesos y muffin a 2500
        - **WHEN** se piden dos cafés y un muffin
        - **THEN** los subtotales son 10040 y 2500 y el total es 12540. Otra conexión ve una cabecera y dos ítems asociados con precios unitarios 5020 y 2500.
        
        #### Scenario: CA-22 rollback ante fallo de escritura
        
        - **GIVEN** dos renglones válidos y un fallo inesperado simulado al insertar el segundo
        - **WHEN** se ejecuta crearPedido
        - **THEN** se revierte la transacción, otra conexión no encuentra cabecera ni ítems nuevos y se recibe extensions.code = INTERNAL_SERVER_ERROR con «Error interno.» sin SQL ni trazas.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status; (openspec instructions tasks --change crear-pedido --json | ConvertFrom-Json) | Select-Object outputPath,rules,template | ConvertTo-Json
        Get-Content -Raw -Encoding UTF8 (Join-Path $root 'design.md'); Get-Content -Raw -Encoding UTF8 (Join-Path $root 'specs/crear-pedido/spec.md')
    
    id       status
    --       ------
    proposal done
    specs    done
    design   done
    tasks    ready
    
    
    {
        "outputPath":  "tasks.md",
        "rules":  [
                      "Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N."
                  ],
        "template":  "# Tasks\n\n## 1. \u003c!-- Task Group Name --\u003e\n\n- [ ] 1.1 \u003c!-- Task description --\u003e\n- [ ] 1.2 \u003c!-- Task description --\u003e\n\n## 2. \u003c!-- Task Group Name --\u003e\n\n- [ ] 2.1 \u003c!-- Task description --\u003e\n- [ ] 2.2 \u003c!-- Task description --\u003e\n"
    }
    # Design
    
    ## Context
    
    `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    
    ## Goals / Non-Goals
    
    Resolver la creación pública con el SDL vigente. Mantener la lógica de negocio en el servicio y las reglas de acceso en los campos sensibles. Quedan fuera los listados, la implementación de nuevas consultas, los cambios de estado, el stock y las modificaciones del frontend.
    
    ### Fragmento SDL vigente
    
    Extracto de `src/graphql/schema.graphql`. Se muestra únicamente el campo pertinente de Mutation. Producto se referencia desde el esquema existente.
    
    ```graphql
    input ItemPedidoInput {
      productoId: ID!
      cantidad: Int!                  # entero entre 1 y 20
    }
    
    input NuevoPedidoInput {
      mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
      cliente: String                 # 1 a 100 caracteres
      items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
    }
    
    enum EstadoPedido {
      PENDIENTE
      EN_PREPARACION
      LISTO
      ENTREGADO
      CANCELADO
    }
    
    type Pedido {
      id: ID!
      mesa: Mesa                      # null = para retirar en la barra
      cliente: String                 # solo BARISTA, MOZO, ADMIN
      estado: EstadoPedido!
      items: [ItemPedido!]!
      total: Int!
      creadoEn: String!
    }
    
    type ItemPedido {
      producto: Producto!
      cantidad: Int!
      subtotal: Int!
    }
    
    type Mesa {
      numero: Int!
      pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    }
    
    type Mutation {
      crearPedido(input: NuevoPedidoInput!): Pedido!
    }
    ```
    
    ## Decisions
    
    Las decisiones 1 a 4 fueron acordadas para este cambio y se documentan para su revisión en el PR.
    
    ### 1. Productos activos (CA-16 y CA-17)
    
    Consultar en bloque los identificadores distintos mediante SQL parametrizado con la condición de activo. Si falta alguno, rechazar todo el pedido. Dar la misma respuesta para ausentes e inactivos evita aceptar productos retirados del menú.
    
    ### 2. Renglones repetidos (CA-18)
    
    Conservar cada posición de la entrada y validar la cantidad por separado. La deduplicación solo optimiza la lectura de productos. Agrupar al persistir alteraría el número de ítems y podría sumar más de 20 unidades en un renglón.
    
    ### 3. Compatibilidad REST transitoria (CA-19 y CA-20)
    
    Hasta completar la migración general, conservar la entrada REST de `pedidos.crear`, sus errores HTTP, sus controles CSRF y sus límites. Separar las validaciones por canal y compartir el cálculo y la persistencia. La vía GraphQL exige productos activos y cantidades de 1 a 20. Nunca elegir la política mediante un campo controlado por el cliente. Aplicar globalmente las nuevas reglas rompería el contrato anterior.
    
    ### 4. Persistencia atómica (CA-21 y CA-22)
    
    Usar un único cliente de `db.pool` para BEGIN, lectura de productos, inserción de cabecera e ítems y COMMIT. Preparar la respuesta con las filas devueltas y los productos ya leídos. Evitar que una lectura en otra conexión intente ver datos sin confirmar. Ante un error antes de confirmar, ejecutar ROLLBACK y liberar el cliente en todos los caminos. Validar antes de escribir por sí solo no cubre un fallo en la segunda inserción.
    
    ### 5. Validación y errores
    
    GraphQL valida la estructura y los escalares antes del resolver. Validar con Zod en la mutación, con tipos generados y sin `any`. Admitir omisión o null para ambos campos opcionales. Mesa entera de 1 a 20 según constante, sin buscar una tabla de mesas. Guardar el número como texto y devolverlo como `Mesa.numero`. Sin mesa, guardar NULL para retiro. Para cliente presente conservar el límite de 1 a 100 caracteres y rechazar contenido solo en blanco.
    
    Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Convertir el ID recibido a entero positivo representable por la columna antes de consultar. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.
    
    Traducir errores de validación y referencias inválidas a `BAD_USER_INPUT` con «Los datos enviados no son válidos.». Usar el formateador común para errores previos al resolver y fallos inesperados (decisiones 30, 31 y 34). Una falla inesperada de escritura devuelve `INTERNAL_SERVER_ERROR` con «Error interno.». Nunca exponer SQL, trazas, datos de entrada ni detalles de Zod.
    
    ### 6. Respuesta y permisos
    
    Cada precio unitario sale de `calcularPrecio(producto)`. Guardarlo en pedido_items, multiplicarlo por cantidad y sumar subtotales en pesos. Mapear abierto a PENDIENTE (decisión 14). Devolver ID y fecha de la fila creada. Resolver los productos desde la lectura en bloque, sin consultas por renglón.
    
    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    
    ## Risks / Trade-offs
    
    - Servidor, Zod o tipos ausentes → verificar antes del ciclo RED. Un error de infraestructura no demuestra el fallo de un criterio.
    - Transacciones con conexiones diferentes → verificar desde otra conexión que un fallo tardío no deja filas. Usar datos aislados y retirar la simulación del fallo.
    - Diferencias entre REST y GraphQL → cubrir ambos contratos mientras convivan.
    
    ## Migration Plan
    
    No se requieren cambios de tablas. Integrar la mutación después de aprobar el cambio y disponer de las dependencias. Para revertir, retirar el registro de la mutación y restaurar el servicio anterior preservando los pedidos confirmados.
    
    # Spec Delta
    
    ## Purpose
    
    Permitir a cualquier visitante crear un pedido para una mesa o para retirar, con importes calculados por el servidor y persistencia completa.
    
    ## ADDED Requirements
    
    ### Requirement: Creación pública
    
    El sistema SHALL permitir crearPedido sin exigir sesión ni rol, con mesa y cliente opcionales.
    
    #### Scenario: CA-1 retiro sin sesión
    
    - **GIVEN** un visitante y un producto activo
    - **WHEN** envía solo un ítem de cantidad 1
    - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    
    #### Scenario: CA-2 mesa sin cliente
    
    - **GIVEN** un pedido válido
    - **WHEN** se indica mesaId 1 sin cliente
    - **THEN** mesa.numero es 1, se guarda la mesa como texto y cliente queda en NULL.
    
    #### Scenario: CA-3 cliente sin mesa
    
    - **GIVEN** una sesión ADMIN y un nombre de 100 caracteres
    - **WHEN** envía ese cliente sin mesa con un ítem válido
    - **THEN** el pedido se crea con mesa null y devuelve el nombre completo.
    
    #### Scenario: CA-4 opcionales nulos
    
    - **GIVEN** un pedido válido sin sesión
    - **WHEN** se envían mesaId y cliente explícitamente null
    - **THEN** se crea un pedido para retirar sin cliente ni errores.
    
    #### Scenario: CA-5 límite superior de mesa y privacidad
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** envía mesaId 20 y cliente Ana y solicita ambos campos
    - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    
    ### Requirement: Validación de la entrada
    
    El sistema SHALL validar con Zod los datos que llegan al resolver y rechazar entradas inválidas sin crear pedidos.
    
    #### Scenario: CA-6 veinte ítems y cantidades máximas
    
    - **GIVEN** 20 productos activos
    - **WHEN** se envían 20 renglones con cantidad 20 cada uno
    - **THEN** se crean 20 renglones con 20 unidades cada uno.
    
    #### Scenario: CA-7 lista vacía
    
    - **GIVEN** un visitante
    - **WHEN** se envía items vacío
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-8 exceso de renglones
    
    - **GIVEN** 21 renglones válidos
    - **WHEN** se envían juntos
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-9 cantidad inferior al mínimo
    
    - **GIVEN** un producto activo
    - **WHEN** se envía cantidad 0 o negativa
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-10 cantidad superior al máximo
    
    - **GIVEN** un producto activo
    - **WHEN** se envía cantidad 21
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-11 cantidad no entera
    
    - **GIVEN** una operación con variables
    - **WHEN** se envía cantidad 1.5 o la cadena "2" en el lugar de un Int
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-12 mesa inexistente
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se indica mesaId 0 o 21
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-13 cliente vacío
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se envía cliente vacío o compuesto solo por espacios
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-14 cliente demasiado largo
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se envía un cliente de 101 caracteres
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-15 identificador inválido
    
    - **GIVEN** un ítem de cantidad 1
    - **WHEN** se envía productoId "abc", "0" o "-1"
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    ### Requirement: Disponibilidad y renglones
    
    El sistema SHALL aceptar solo productos activos y conservar los renglones repetidos, con cantidades independientes.
    
    #### Scenario: CA-16 producto inexistente
    
    - **GIVEN** un renglón válido y otro con un ID ausente
    - **WHEN** se solicita el pedido completo
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-17 producto inactivo
    
    - **GIVEN** un producto retirado del catálogo
    - **WHEN** se solicita una unidad de ese producto
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-18 producto repetido
    
    - **GIVEN** un muffin activo de 2500 pesos
    - **WHEN** se envían dos renglones del mismo ID con cantidades 20 y 1
    - **THEN** se guardan y devuelven dos renglones con esas cantidades, subtotales 50000 y 2500 y total 52500.
    
    ### Requirement: Compatibilidad REST transitoria
    
    El sistema SHALL preservar el contrato de POST /api/pedidos hasta completar la migración general.
    
    #### Scenario: CA-19 límite previo de REST
    
    - **GIVEN** una petición REST válida con mesa y cliente
    - **WHEN** se solicitan 100 unidades de un producto activo
    - **THEN** REST devuelve HTTP 201 y conserva la cantidad y el total calculado.
    
    #### Scenario: CA-20 obligatoriedad previa de REST
    
    - **GIVEN** una petición REST con ítems válidos
    - **WHEN** se omite mesa o se omite cliente
    - **THEN** REST devuelve HTTP 400 sin crear filas y mantiene su formato de error HTTP.
    
    ### Requirement: Cálculo y persistencia atómica
    
    El sistema SHALL usar calcularPrecio y confirmar la cabecera y sus ítems en una única transacción o revertir todas las escrituras.
    
    #### Scenario: CA-21 confirmación e importes
    
    - **GIVEN** Espresso Pocillo Brasil a 5020 pesos y muffin a 2500
    - **WHEN** se piden dos cafés y un muffin
    - **THEN** los subtotales son 10040 y 2500 y el total es 12540. Otra conexión ve una cabecera y dos ítems asociados con precios unitarios 5020 y 2500.
    
    #### Scenario: CA-22 rollback ante fallo de escritura
    
    - **GIVEN** dos renglones válidos y un fallo inesperado simulado al insertar el segundo
    - **WHEN** se ejecuta crearPedido
    - **THEN** se revierte la transacción, otra conexión no encuentra cabecera ni ítems nuevos y se recibe extensions.code = INTERNAL_SERVER_ERROR con «Error interno.» sin SQL ni trazas.
    
    ✓ • 2.03s

## Assistant

Creé `spec.md` con 22 criterios. Voy a completar `tasks.md` y verificar que cada criterio figure en RED y GREEN. Las pruebas de compatibilidad REST que ya pasen se conservarán como controles de regresión.

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'tasks.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Tasks
        
        Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y las cuatro decisiones de design.md. Verificar que POST /graphql responda a `{ __typename }` con Query y estén disponibles Zod, los tipos generados y PostgreSQL.
        - [ ] 1.2 Registrar la línea de base de los cuatro comandos de la sección 4, incluidas las pruebas REST de pedidos y seguridad. Identificar cualquier fallo previo al ciclo RED.
        
        ## 2. Pruebas en rojo (RED)
        
        - [ ] 2.1 CA-1, CA-2, CA-3, CA-4 y CA-5. Incluir las pruebas de creación pública en npm test. Verificar los fallos de creación, opcionales, estado y protección de cliente con datos aislados.
        - [ ] 2.2 CA-6, CA-7, CA-8, CA-9, CA-10 y CA-11. Probar límites de lista y cantidades, incluidos errores de coerción GraphQL. Comprobar en npm test las diferencias frente al código y mensaje esperados y la ausencia de escrituras inválidas.
        - [ ] 2.3 CA-12, CA-13, CA-14 y CA-15. Probar mesa, cliente e ID inválidos y verificar en npm test el rechazo esperado sin filas nuevas.
        - [ ] 2.4 CA-16, CA-17 y CA-18. Probar productos ausentes, inactivos y repetidos. Verificar que npm test detecte los comportamientos pendientes, incluidos subtotales y número de renglones.
        - [ ] 2.5 CA-19 y CA-20. Cubrir el contrato REST antes de modificar el servicio. Registrar los resultados de npm test y conservar en verde las regresiones ya cubiertas sin forzar fallos.
        - [ ] 2.6 CA-21 y CA-22. Probar los importes y la confirmación desde otra conexión. Simular de forma aislada un fallo en la segunda escritura de ítem, comprobar que se detecte cualquier persistencia parcial y restaurar los datos. Verificar en npm test que la prueba alcance el fallo previsto o registrar que aún falta la vía de creación.
        
        ## 3. Implementación en verde (GREEN)
        
        - [ ] 3.1 CA-19 y CA-20. Separar la validación REST de la entrada GraphQL manteniendo el contrato anterior. Verificar HTTP 201 y 400 y las pruebas de CSRF existentes.
        - [ ] 3.2 CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Validar la mutación con Zod y aplicar los límites del servicio para GraphQL. Verificar BAD_USER_INPUT y los mensajes fijos con npm test. Comprobar el caso válido máximo al integrar la persistencia.
        - [ ] 3.3 CA-16, CA-17, CA-18, CA-21 y CA-22. Resolver los productos activos en bloque, conservar renglones, calcular precios y guardar todo con SQL parametrizado en una conexión. Verificar en npm test la confirmación, el rollback y la liberación del cliente con la mutación conectada.
        - [ ] 3.4 CA-1, CA-2, CA-3, CA-4 y CA-5. Completar la respuesta de la mutación pública, los opcionales, el mapeo de abierto a PENDIENTE y los permisos de campos anidados. Verificar que pasen los 22 criterios y se respete CA-10 de autorizacion-rol.
        
        ## 4. Verificación final
        
        - [ ] 4.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
        - [ ] 4.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
        - [ ] 4.3 Ejecutar `docker compose exec app npm run check:security` y confirmar el ✔ final.
        - [ ] 4.4 Ejecutar `docker compose exec app npm run typecheck` sin errores. Resumir en el PR validación, permisos, errores, atomicidad y compatibilidad REST.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        
        openspec validate crear-pedido --strict; Write-Output "exit=$LASTEXITCODE"; openspec status --change crear-pedido; git status -sb -uall; $t=Get-Content -Raw (Join-Path $root tasks.md); $part=$t -split '## [0-9]\.'; foreach($i in 2,3){([regex]::Matches($part[$i],'CA-\d+').Value | Sort-Object -Unique).Count}; rg -c '^- \[ \]' $root/tasks.md
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $root=(Resolve-Path 'openspec/changes/crear-pedido').Path; $path=Join-Path $root 'tasks.md'; if(Test-Path -LiteralPath $path){throw 'Ya existe'}; [System.IO.Directory]::CreateDirectory((Split-Path $path)) | Out-Null; [System.IO.File]::WriteAllText($path, @'
        # Tasks
        
        Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y las cuatro decisiones de design.md. Verificar que POST /graphql responda a `{ __typename }` con Query y estén disponibles Zod, los tipos generados y PostgreSQL.
        - [ ] 1.2 Registrar la línea de base de los cuatro comandos de la sección 4, incluidas las pruebas REST de pedidos y seguridad. Identificar cualquier fallo previo al ciclo RED.
        
        ## 2. Pruebas en rojo (RED)
        
        - [ ] 2.1 CA-1, CA-2, CA-3, CA-4 y CA-5. Incluir las pruebas de creación pública en npm test. Verificar los fallos de creación, opcionales, estado y protección de cliente con datos aislados.
        - [ ] 2.2 CA-6, CA-7, CA-8, CA-9, CA-10 y CA-11. Probar límites de lista y cantidades, incluidos errores de coerción GraphQL. Comprobar en npm test las diferencias frente al código y mensaje esperados y la ausencia de escrituras inválidas.
        - [ ] 2.3 CA-12, CA-13, CA-14 y CA-15. Probar mesa, cliente e ID inválidos y verificar en npm test el rechazo esperado sin filas nuevas.
        - [ ] 2.4 CA-16, CA-17 y CA-18. Probar productos ausentes, inactivos y repetidos. Verificar que npm test detecte los comportamientos pendientes, incluidos subtotales y número de renglones.
        - [ ] 2.5 CA-19 y CA-20. Cubrir el contrato REST antes de modificar el servicio. Registrar los resultados de npm test y conservar en verde las regresiones ya cubiertas sin forzar fallos.
        - [ ] 2.6 CA-21 y CA-22. Probar los importes y la confirmación desde otra conexión. Simular de forma aislada un fallo en la segunda escritura de ítem, comprobar que se detecte cualquier persistencia parcial y restaurar los datos. Verificar en npm test que la prueba alcance el fallo previsto o registrar que aún falta la vía de creación.
        
        ## 3. Implementación en verde (GREEN)
        
        - [ ] 3.1 CA-19 y CA-20. Separar la validación REST de la entrada GraphQL manteniendo el contrato anterior. Verificar HTTP 201 y 400 y las pruebas de CSRF existentes.
        - [ ] 3.2 CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Validar la mutación con Zod y aplicar los límites del servicio para GraphQL. Verificar BAD_USER_INPUT y los mensajes fijos con npm test. Comprobar el caso válido máximo al integrar la persistencia.
        - [ ] 3.3 CA-16, CA-17, CA-18, CA-21 y CA-22. Resolver los productos activos en bloque, conservar renglones, calcular precios y guardar todo con SQL parametrizado en una conexión. Verificar en npm test la confirmación, el rollback y la liberación del cliente con la mutación conectada.
        - [ ] 3.4 CA-1, CA-2, CA-3, CA-4 y CA-5. Completar la respuesta de la mutación pública, los opcionales, el mapeo de abierto a PENDIENTE y los permisos de campos anidados. Verificar que pasen los 22 criterios y se respete CA-10 de autorizacion-rol.
        
        ## 4. Verificación final
        
        - [ ] 4.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
        - [ ] 4.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
        - [ ] 4.3 Ejecutar `docker compose exec app npm run check:security` y confirmar el ✔ final.
        - [ ] 4.4 Ejecutar `docker compose exec app npm run typecheck` sin errores. Resumir en el PR validación, permisos, errores, atomicidad y compatibilidad REST.
        
        '@); (openspec status --change crear-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status;
        
        openspec validate crear-pedido --strict; Write-Output "exit=$LASTEXITCODE"; openspec status --change crear-pedido; git status -sb -uall; $t=Get-Content -Raw (Join-Path $root tasks.md); $part=$t -split '## [0-9]\.'; foreach($i in 2,3){([regex]::Matches($part[$i],'CA-\d+').Value | Sort-Object -Unique).Count}; rg -c '^- \[ \]' $root/tasks.md
    
    id       status
    --       ------
    proposal done
    specs    done
    design   done
    tasks    done
    
    
    Change 'crear-pedido' is valid
    exit=0
    - Loading change status...
    Change: crear-pedido
    Schema: spec-driven
    Change root: C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\crear-pedido
    Progress: 4/4 artifacts complete
    
    [x] proposal
    [x] specs
    [x] design
    [x] tasks
    
    All planning artifacts complete!
    Next: openspec instructions apply --change "crear-pedido" --json
    ## feat/crear-pedido
    ?? openspec/changes/crear-pedido/.openspec.yaml
    ?? openspec/changes/crear-pedido/design.md
    ?? openspec/changes/crear-pedido/proposal.md
    ?? openspec/changes/crear-pedido/specs/crear-pedido/spec.md
    ?? openspec/changes/crear-pedido/tasks.md
    22
    22
    16
    ✓ • 2.84s

## Assistant

## Change `crear-pedido` creado y validado ✅

**Rama:** `feat/crear-pedido`  
**Estado:** planificación completa, pendiente de aprobación manual.

### Artefactos generados

| Archivo | Contenido |
|---|---|
| [proposal.md](openspec/changes/crear-pedido/proposal.md) | Motivación, alcance e impacto de la funcionalidad 4. |
| [design.md](openspec/changes/crear-pedido/design.md) | Fragmento SDL, arquitectura, validaciones, errores y decisiones para el PR. |
| [spec.md](openspec/changes/crear-pedido/specs/crear-pedido/spec.md) | 22 criterios de aceptación en formato GIVEN / WHEN / THEN. |
| [tasks.md](openspec/changes/crear-pedido/tasks.md) | 16 tareas siguiendo el flujo SDD → TDD. |

### Decisiones incorporadas

Las cuatro decisiones aprobadas quedaron documentadas en `design.md`.

| Decisión | Criterios asociados |
|---|---|
| Rechazar productos inexistentes o inactivos con `BAD_USER_INPUT`. | CA-16 y CA-17 |
| Conservar renglones repetidos y aplicar límites por ítem. | CA-18 |
| Preservar transitoriamente el contrato REST. | CA-19 y CA-20 |
| Persistencia transaccional con rollback ante fallos. | CA-21 y CA-22 |

### Cobertura de la especificación

| Criterios | Funcionalidad |
|---|---|
| CA-1 a CA-5 | Creación pública, campos opcionales, estado inicial y privacidad. |
| CA-6 a CA-15 | Validación con Zod, límites de ítems, cantidades, mesa, cliente e identificadores. |
| CA-16 a CA-18 | Disponibilidad de productos y renglones repetidos. |
| CA-19 y CA-20 | Compatibilidad REST transitoria. |
| CA-21 y CA-22 | Cálculo de importes, transacción y rollback. |

Verifiqué que los **22 criterios estén contemplados tanto en RED como en GREEN**.

### Resultado de la validación

```console
$ openspec validate crear-pedido --strict
Change 'crear-pedido' is valid
```

**Código de salida 0.**

| Verificación | Resultado |
|---|---|
| Artefactos completos | 4/4 |
| Criterios de aceptación | 22 |
| Tareas completadas | 0/16 |
| Validación estricta | ✅ Aprobada |

### Integridad del proyecto

- Sin implementación de código ni escritura de tests.
- Sin instalación de dependencias.
- Sin modificaciones a `decisiones.md` ni al esquema GraphQL.
- Sin modificaciones a otros changes.
- Sin tareas marcadas ni commits.

Git muestra únicamente los cuatro artefactos nuevos y el `.openspec.yaml` generado automáticamente.

**El change está listo para tu revisión y el PR de especificación.**

## User

Retomá el change crear-pedido en la rama feat/crear-pedido.

Revisé los cuatro artefactos. Antes del PR, ajustá lo siguiente:

- Reorganizá tasks.md en ciclos pequeños RED → GREEN, respetando las dependencias entre tareas y siguiendo el estilo de autorizacion-rol.
- Conservá los tests de regresión REST que ya estén en verde, sin forzar fallos.
- Ampliá CA-15 con IDs decimales y valores fuera del rango de la columna de PostgreSQL.
- Verificá que el tratamiento de errores de coerción GraphQL de CA-11 sea compatible con formatError. Si requiere cambios de otra funcionalidad, documentá la dependencia.

Conservá los 22 criterios y las cuatro decisiones propuestas para el PR.

Validá con openspec validate crear-pedido --strict.

Aprobación manual para cada cambio. Modificá únicamente los artefactos del change. No implementes código, no escribas tests, no hagas commits ni marques tasks.md.

## Assistant

Voy a usar `openspec-update-change` para revisar los ciclos RED → GREEN y contrastar CA-11 con `formatError` y CA-15 con la columna de PostgreSQL. Te presentaré los ajustes por archivo para aprobación antes de escribirlos.

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md,AGENTS.md,C:/Users/alefa/.agents/skills/openspec-update-change/SKILL.md; git status -sb; openspec list --json; openspec status --change crear-pedido --json
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md,AGENTS.md,C:/Users/alefa/.agents/skills/openspec-update-change/SKILL.md; git status -sb; openspec list --json; openspec status --change crear-pedido --json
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
    ## feat/crear-pedido
    ?? openspec/changes/crear-pedido/
    {
      "changes": [
        {
          "name": "crear-pedido",
          "completedTasks": 0,
          "totalTasks": 16,
          "lastModified": "2026-12-14T17:26:28.774Z",
          "status": "in-progress"
        },
        {
          "name": "catalogo-productos",
          "completedTasks": 0,
          "totalTasks": 12,
          "lastModified": "2026-12-14T16:52:25.085Z",
          "status": "in-progress"
        },
        {
          "name": "sesion",
          "completedTasks": 0,
          "totalTasks": 0,
          "lastModified": "2026-12-14T15:25:36.626Z",
          "status": "no-tasks"
        },
        {
          "name": "servidor-graphql",
          "completedTasks": 1,
          "totalTasks": 30,
          "lastModified": "2026-12-14T15:25:36.624Z",
          "status": "in-progress"
        },
        {
          "name": "autorizacion-rol",
          "completedTasks": 16,
          "totalTasks": 16,
          "lastModified": "2026-12-14T15:25:36.620Z",
          "status": "complete"
        }
      ],
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    {
      "changeName": "crear-pedido",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "changesDir": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\proposal.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\specs\\**\\*.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\specs\\crear-pedido\\spec.md"
          ]
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\design.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\design.md"
          ]
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\tasks.md",
          "existingOutputPaths": [
            "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\crear-pedido\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"crear-pedido\" --json to inspect implementation progress."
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
          "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4"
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
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    ✓ • 1.98s

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/crear-pedido/*.md,openspec/changes/crear-pedido/specs/crear-pedido/spec.md; Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/tasks.md -TotalCount 18; rg -n 'SERIAL|producto_id' docker/initdb/01-esquema.sql; Get-Content -Encoding UTF8 src/graphql/seguridad.ts | Select-Object -Last 36; rg -n 'coerci|BAD_USER_INPUT|formatError' openspec/changes/servidor-graphql/design.md; docker compose exec app node -p "require.resolve('@apollo/server')"; (openspec instructions tasks --change crear-pedido --json | ConvertFrom-Json).rules
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/crear-pedido/*.md,openspec/changes/crear-pedido/specs/crear-pedido/spec.md; Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/tasks.md -TotalCount 18; rg -n 'SERIAL|producto_id' docker/initdb/01-esquema.sql; Get-Content -Encoding UTF8 src/graphql/seguridad.ts | Select-Object -Last 36; rg -n 'coerci|BAD_USER_INPUT|formatError' openspec/changes/servidor-graphql/design.md; docker compose exec app node -p "require.resolve('@apollo/server')"; (openspec instructions tasks --change crear-pedido --json | ConvertFrom-Json).rules
    # Design
    
    ## Context
    
    `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    
    ## Goals / Non-Goals
    
    Resolver la creación pública con el SDL vigente. Mantener la lógica de negocio en el servicio y las reglas de acceso en los campos sensibles. Quedan fuera los listados, la implementación de nuevas consultas, los cambios de estado, el stock y las modificaciones del frontend.
    
    ### Fragmento SDL vigente
    
    Extracto de `src/graphql/schema.graphql`. Se muestra únicamente el campo pertinente de Mutation. Producto se referencia desde el esquema existente.
    
    ```graphql
    input ItemPedidoInput {
      productoId: ID!
      cantidad: Int!                  # entero entre 1 y 20
    }
    
    input NuevoPedidoInput {
      mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
      cliente: String                 # 1 a 100 caracteres
      items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
    }
    
    enum EstadoPedido {
      PENDIENTE
      EN_PREPARACION
      LISTO
      ENTREGADO
      CANCELADO
    }
    
    type Pedido {
      id: ID!
      mesa: Mesa                      # null = para retirar en la barra
      cliente: String                 # solo BARISTA, MOZO, ADMIN
      estado: EstadoPedido!
      items: [ItemPedido!]!
      total: Int!
      creadoEn: String!
    }
    
    type ItemPedido {
      producto: Producto!
      cantidad: Int!
      subtotal: Int!
    }
    
    type Mesa {
      numero: Int!
      pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    }
    
    type Mutation {
      crearPedido(input: NuevoPedidoInput!): Pedido!
    }
    ```
    
    ## Decisions
    
    Las decisiones 1 a 4 fueron acordadas para este cambio y se documentan para su revisión en el PR.
    
    ### 1. Productos activos (CA-16 y CA-17)
    
    Consultar en bloque los identificadores distintos mediante SQL parametrizado con la condición de activo. Si falta alguno, rechazar todo el pedido. Dar la misma respuesta para ausentes e inactivos evita aceptar productos retirados del menú.
    
    ### 2. Renglones repetidos (CA-18)
    
    Conservar cada posición de la entrada y validar la cantidad por separado. La deduplicación solo optimiza la lectura de productos. Agrupar al persistir alteraría el número de ítems y podría sumar más de 20 unidades en un renglón.
    
    ### 3. Compatibilidad REST transitoria (CA-19 y CA-20)
    
    Hasta completar la migración general, conservar la entrada REST de `pedidos.crear`, sus errores HTTP, sus controles CSRF y sus límites. Separar las validaciones por canal y compartir el cálculo y la persistencia. La vía GraphQL exige productos activos y cantidades de 1 a 20. Nunca elegir la política mediante un campo controlado por el cliente. Aplicar globalmente las nuevas reglas rompería el contrato anterior.
    
    ### 4. Persistencia atómica (CA-21 y CA-22)
    
    Usar un único cliente de `db.pool` para BEGIN, lectura de productos, inserción de cabecera e ítems y COMMIT. Preparar la respuesta con las filas devueltas y los productos ya leídos. Evitar que una lectura en otra conexión intente ver datos sin confirmar. Ante un error antes de confirmar, ejecutar ROLLBACK y liberar el cliente en todos los caminos. Validar antes de escribir por sí solo no cubre un fallo en la segunda inserción.
    
    ### 5. Validación y errores
    
    GraphQL valida la estructura y los escalares antes del resolver. Validar con Zod en la mutación, con tipos generados y sin `any`. Admitir omisión o null para ambos campos opcionales. Mesa entera de 1 a 20 según constante, sin buscar una tabla de mesas. Guardar el número como texto y devolverlo como `Mesa.numero`. Sin mesa, guardar NULL para retiro. Para cliente presente conservar el límite de 1 a 100 caracteres y rechazar contenido solo en blanco.
    
    Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Convertir el ID recibido a entero positivo representable por la columna antes de consultar. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.
    
    Traducir errores de validación y referencias inválidas a `BAD_USER_INPUT` con «Los datos enviados no son válidos.». Usar el formateador común para errores previos al resolver y fallos inesperados (decisiones 30, 31 y 34). Una falla inesperada de escritura devuelve `INTERNAL_SERVER_ERROR` con «Error interno.». Nunca exponer SQL, trazas, datos de entrada ni detalles de Zod.
    
    ### 6. Respuesta y permisos
    
    Cada precio unitario sale de `calcularPrecio(producto)`. Guardarlo en pedido_items, multiplicarlo por cantidad y sumar subtotales en pesos. Mapear abierto a PENDIENTE (decisión 14). Devolver ID y fecha de la fila creada. Resolver los productos desde la lectura en bloque, sin consultas por renglón.
    
    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    
    ## Risks / Trade-offs
    
    - Servidor, Zod o tipos ausentes → verificar antes del ciclo RED. Un error de infraestructura no demuestra el fallo de un criterio.
    - Transacciones con conexiones diferentes → verificar desde otra conexión que un fallo tardío no deja filas. Usar datos aislados y retirar la simulación del fallo.
    - Diferencias entre REST y GraphQL → cubrir ambos contratos mientras convivan.
    
    ## Migration Plan
    
    No se requieren cambios de tablas. Integrar la mutación después de aprobar el cambio y disponer de las dependencias. Para revertir, retirar el registro de la mutación y restaurar el servicio anterior preservando los pedidos confirmados.
    # Proposal
    
    ## Why
    
    La funcionalidad 4 permite pedir desde el menú sin iniciar sesión, tanto para una mesa como para retirar. El servicio actual exige mesa y cliente y puede dejar pedidos incompletos si falla una escritura.
    
    ## What Changes
    
    - Exponer `crearPedido` con mesa y cliente opcionales y validar la entrada con Zod.
    - Admitir entre 1 y 20 renglones y entre 1 y 20 unidades por renglón, incluso si se repite un producto.
    - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    - Calcular los importes con `calcularPrecio` y guardar el pedido completo en una transacción con estado inicial `PENDIENTE` en GraphQL.
    - Mantener el contrato REST hasta completar la migración general.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `crear-pedido` cubre la creación pública, la validación, los importes y la persistencia atómica del pedido.
    
    ### Modified Capabilities
    
    Ninguna. Se respeta el acceso público definido en CA-10 de `autorizacion-rol`.
    
    ## Impact
    
    La implementación futura afectará a los resolvers de mutación y campos del pedido, al servicio de pedidos y a las pruebas. Requiere el servidor GraphQL, tipos generados, Zod y PostgreSQL. Se mantienen el SDL, las tablas y el frontend.
    # Tasks
    
    Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    
    ## 1. Preparación
    
    - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y las cuatro decisiones de design.md. Verificar que POST /graphql responda a `{ __typename }` con Query y estén disponibles Zod, los tipos generados y PostgreSQL.
    - [ ] 1.2 Registrar la línea de base de los cuatro comandos de la sección 4, incluidas las pruebas REST de pedidos y seguridad. Identificar cualquier fallo previo al ciclo RED.
    
    ## 2. Pruebas en rojo (RED)
    
    - [ ] 2.1 CA-1, CA-2, CA-3, CA-4 y CA-5. Incluir las pruebas de creación pública en npm test. Verificar los fallos de creación, opcionales, estado y protección de cliente con datos aislados.
    - [ ] 2.2 CA-6, CA-7, CA-8, CA-9, CA-10 y CA-11. Probar límites de lista y cantidades, incluidos errores de coerción GraphQL. Comprobar en npm test las diferencias frente al código y mensaje esperados y la ausencia de escrituras inválidas.
    - [ ] 2.3 CA-12, CA-13, CA-14 y CA-15. Probar mesa, cliente e ID inválidos y verificar en npm test el rechazo esperado sin filas nuevas.
    - [ ] 2.4 CA-16, CA-17 y CA-18. Probar productos ausentes, inactivos y repetidos. Verificar que npm test detecte los comportamientos pendientes, incluidos subtotales y número de renglones.
    - [ ] 2.5 CA-19 y CA-20. Cubrir el contrato REST antes de modificar el servicio. Registrar los resultados de npm test y conservar en verde las regresiones ya cubiertas sin forzar fallos.
    - [ ] 2.6 CA-21 y CA-22. Probar los importes y la confirmación desde otra conexión. Simular de forma aislada un fallo en la segunda escritura de ítem, comprobar que se detecte cualquier persistencia parcial y restaurar los datos. Verificar en npm test que la prueba alcance el fallo previsto o registrar que aún falta la vía de creación.
    
    ## 3. Implementación en verde (GREEN)
    
    - [ ] 3.1 CA-19 y CA-20. Separar la validación REST de la entrada GraphQL manteniendo el contrato anterior. Verificar HTTP 201 y 400 y las pruebas de CSRF existentes.
    - [ ] 3.2 CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Validar la mutación con Zod y aplicar los límites del servicio para GraphQL. Verificar BAD_USER_INPUT y los mensajes fijos con npm test. Comprobar el caso válido máximo al integrar la persistencia.
    - [ ] 3.3 CA-16, CA-17, CA-18, CA-21 y CA-22. Resolver los productos activos en bloque, conservar renglones, calcular precios y guardar todo con SQL parametrizado en una conexión. Verificar en npm test la confirmación, el rollback y la liberación del cliente con la mutación conectada.
    - [ ] 3.4 CA-1, CA-2, CA-3, CA-4 y CA-5. Completar la respuesta de la mutación pública, los opcionales, el mapeo de abierto a PENDIENTE y los permisos de campos anidados. Verificar que pasen los 22 criterios y se respete CA-10 de autorizacion-rol.
    
    ## 4. Verificación final
    
    - [ ] 4.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
    - [ ] 4.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
    - [ ] 4.3 Ejecutar `docker compose exec app npm run check:security` y confirmar el ✔ final.
    - [ ] 4.4 Ejecutar `docker compose exec app npm run typecheck` sin errores. Resumir en el PR validación, permisos, errores, atomicidad y compatibilidad REST.
    # Spec Delta
    
    ## Purpose
    
    Permitir a cualquier visitante crear un pedido para una mesa o para retirar, con importes calculados por el servidor y persistencia completa.
    
    ## ADDED Requirements
    
    ### Requirement: Creación pública
    
    El sistema SHALL permitir crearPedido sin exigir sesión ni rol, con mesa y cliente opcionales.
    
    #### Scenario: CA-1 retiro sin sesión
    
    - **GIVEN** un visitante y un producto activo
    - **WHEN** envía solo un ítem de cantidad 1
    - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    
    #### Scenario: CA-2 mesa sin cliente
    
    - **GIVEN** un pedido válido
    - **WHEN** se indica mesaId 1 sin cliente
    - **THEN** mesa.numero es 1, se guarda la mesa como texto y cliente queda en NULL.
    
    #### Scenario: CA-3 cliente sin mesa
    
    - **GIVEN** una sesión ADMIN y un nombre de 100 caracteres
    - **WHEN** envía ese cliente sin mesa con un ítem válido
    - **THEN** el pedido se crea con mesa null y devuelve el nombre completo.
    
    #### Scenario: CA-4 opcionales nulos
    
    - **GIVEN** un pedido válido sin sesión
    - **WHEN** se envían mesaId y cliente explícitamente null
    - **THEN** se crea un pedido para retirar sin cliente ni errores.
    
    #### Scenario: CA-5 límite superior de mesa y privacidad
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** envía mesaId 20 y cliente Ana y solicita ambos campos
    - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    
    ### Requirement: Validación de la entrada
    
    El sistema SHALL validar con Zod los datos que llegan al resolver y rechazar entradas inválidas sin crear pedidos.
    
    #### Scenario: CA-6 veinte ítems y cantidades máximas
    
    - **GIVEN** 20 productos activos
    - **WHEN** se envían 20 renglones con cantidad 20 cada uno
    - **THEN** se crean 20 renglones con 20 unidades cada uno.
    
    #### Scenario: CA-7 lista vacía
    
    - **GIVEN** un visitante
    - **WHEN** se envía items vacío
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-8 exceso de renglones
    
    - **GIVEN** 21 renglones válidos
    - **WHEN** se envían juntos
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-9 cantidad inferior al mínimo
    
    - **GIVEN** un producto activo
    - **WHEN** se envía cantidad 0 o negativa
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-10 cantidad superior al máximo
    
    - **GIVEN** un producto activo
    - **WHEN** se envía cantidad 21
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-11 cantidad no entera
    
    - **GIVEN** una operación con variables
    - **WHEN** se envía cantidad 1.5 o la cadena "2" en el lugar de un Int
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-12 mesa inexistente
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se indica mesaId 0 o 21
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-13 cliente vacío
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se envía cliente vacío o compuesto solo por espacios
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-14 cliente demasiado largo
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se envía un cliente de 101 caracteres
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-15 identificador inválido
    
    - **GIVEN** un ítem de cantidad 1
    - **WHEN** se envía productoId "abc", "0" o "-1"
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    ### Requirement: Disponibilidad y renglones
    
    El sistema SHALL aceptar solo productos activos y conservar los renglones repetidos, con cantidades independientes.
    
    #### Scenario: CA-16 producto inexistente
    
    - **GIVEN** un renglón válido y otro con un ID ausente
    - **WHEN** se solicita el pedido completo
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-17 producto inactivo
    
    - **GIVEN** un producto retirado del catálogo
    - **WHEN** se solicita una unidad de ese producto
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-18 producto repetido
    
    - **GIVEN** un muffin activo de 2500 pesos
    - **WHEN** se envían dos renglones del mismo ID con cantidades 20 y 1
    - **THEN** se guardan y devuelven dos renglones con esas cantidades, subtotales 50000 y 2500 y total 52500.
    
    ### Requirement: Compatibilidad REST transitoria
    
    El sistema SHALL preservar el contrato de POST /api/pedidos hasta completar la migración general.
    
    #### Scenario: CA-19 límite previo de REST
    
    - **GIVEN** una petición REST válida con mesa y cliente
    - **WHEN** se solicitan 100 unidades de un producto activo
    - **THEN** REST devuelve HTTP 201 y conserva la cantidad y el total calculado.
    
    #### Scenario: CA-20 obligatoriedad previa de REST
    
    - **GIVEN** una petición REST con ítems válidos
    - **WHEN** se omite mesa o se omite cliente
    - **THEN** REST devuelve HTTP 400 sin crear filas y mantiene su formato de error HTTP.
    
    ### Requirement: Cálculo y persistencia atómica
    
    El sistema SHALL usar calcularPrecio y confirmar la cabecera y sus ítems en una única transacción o revertir todas las escrituras.
    
    #### Scenario: CA-21 confirmación e importes
    
    - **GIVEN** Espresso Pocillo Brasil a 5020 pesos y muffin a 2500
    - **WHEN** se piden dos cafés y un muffin
    - **THEN** los subtotales son 10040 y 2500 y el total es 12540. Otra conexión ve una cabecera y dos ítems asociados con precios unitarios 5020 y 2500.
    
    #### Scenario: CA-22 rollback ante fallo de escritura
    
    - **GIVEN** dos renglones válidos y un fallo inesperado simulado al insertar el segundo
    - **WHEN** se ejecuta crearPedido
    - **THEN** se revierte la transacción, otra conexión no encuentra cabecera ni ítems nuevos y se recibe extensions.code = INTERNAL_SERVER_ERROR con «Error interno.» sin SQL ni trazas.
    # Tasks
    
    ## 1. Preparación
    
    - [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y anotar en el PR qué pasa y qué falla antes de este change.
    - [x] 1.2 Verificar que `graphql` 16 esté instalado en el contenedor: `docker compose exec app node -e "console.log(require('graphql/package.json').version)"` imprime 16.x.
    - [x] 1.3 Crear `tests/autorizacion.test.ts` vacío, sin importar `tests/helpers.ts` (design, decisión 6), y agregarlo al script `npm test` en `package.json`. Los tests de este archivo se nombran con el formato `Requisito <nombre exacto del requisito en spec.md>: <comportamiento>`. Verificar que `docker compose exec app npm test` lo ejecute.
    
    ## 2. Contexto de la sesión
    
    - [x] 2.1 Test (rojo): `Requisito Operaciones públicas: el contexto tiene usuario null sin sesión` y `Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión`. La sesión se arma en el `Map` `sesiones` de `src/middleware/sesion.ts`, sin base de datos. Verificar que fallen con `npm test`.
    - [x] 2.2 Implementar `src/graphql/contexto.ts` con `obtenerSesion(req)` (design, decisión 1). Verificar que los tests de 2.1 pasen.
    
    ## 3. Funciones de autorización
    
    - [x] 3.1 Test (rojo): `Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión` (mensaje "Necesitás iniciar sesión.") y `Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión`. Verificar que fallen.
    - [x] 3.2 Implementar `requerirSesion` en `src/graphql/seguridad.ts` (design, decisiones 2 y 4). Verificar que los tests de 3.1 pasen.
    - [x] 3.3 Test (rojo), con mensaje "No tenés permisos para esta operación." en los casos `FORBIDDEN`:
    7:    id        SERIAL PRIMARY KEY,
    16:    id               SERIAL PRIMARY KEY,
    29:    id        SERIAL PRIMARY KEY,
    38:    id             SERIAL PRIMARY KEY,
    40:    producto_id    INTEGER NOT NULL REFERENCES productos(id),
    46:    id           SERIAL PRIMARY KEY,
    }
    
    function esCodigoEsperado(codigo: unknown): codigo is CodigoEsperado {
      return CODIGOS_ESPERADOS.some((esperado) => esperado === codigo);
    }
    
    /**
     * Error con solo el código y su mensaje fijo. No copia `locations`, `path`
     * ni otras extensiones, así que nunca lleva stacktrace, SQL ni datos de la
     * entrada (design.md, secciones 4 y 5).
     */
    function errorConMensajeFijo(codigo: keyof typeof MENSAJES): GraphQLFormattedError {
      return { message: MENSAJES[codigo], extensions: { code: codigo } };
    }
    
    /**
     * `formatError` de Apollo Server (decisiones 30 y 31):
     * - GRAPHQL_VALIDATION_FAILED se convierte en BAD_USER_INPUT.
     * - Un código esperado se mantiene, con su mensaje fijo.
     * - Cualquier otro error se convierte en INTERNAL_SERVER_ERROR; el detalle
     *   se registra solo en el log del servidor.
     */
    export function formatError(formattedError: GraphQLFormattedError, error: unknown): GraphQLFormattedError {
      const codigo = formattedError.extensions?.code;
    
      if (codigo === 'GRAPHQL_VALIDATION_FAILED') {
        return errorConMensajeFijo('BAD_USER_INPUT');
      }
      if (esCodigoEsperado(codigo)) {
        return errorConMensajeFijo(codigo);
      }
    
      const detalle = error instanceof Error ? error.message : formattedError.message;
      console.error('[graphql]', detalle);
      return errorConMensajeFijo('INTERNAL_SERVER_ERROR');
    }
    10:- `crearContexto` (`src/graphql/contexto.ts`) y `formatError` (`src/graphql/seguridad.ts`) existen y tienen tests unitarios (change `autorizacion-rol`).
    51:    formatError,                              // de seguridad.ts (dec. 30, 31 y 34)
    62:- `includeStacktraceInErrorResponses` se pone en `false` aunque `formatError` ya descarta todo lo que no sea `message` y `extensions.code`. Son dos barreras: si una no alcanza, queda la otra.
    63:- `formatError` ya convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`. Falta agregar `BAD_REQUEST` → `BAD_USER_INPUT` (dec. 34). Es el único cambio en `seguridad.ts`, y su test unitario se agrega en el archivo de este change.
    72:- **Error de un plugin durante el arranque** (`serverWillStart` que lanza): el detalle queda en el log ("An error occurred during Apollo Server startup...") y cada petición a `/graphql` responde 500 con un error `INTERNAL_SERVER_ERROR` que pasa por `formatError`. Con el `formatError` de `seguridad.ts` sale como "Error interno.", sin el detalle. Este change no usa plugins con `serverWillStart`, así que es un caso teórico.
    110:- `introspection: config.nodeEnv !== 'production'`. En producción, una consulta a `__schema` o `__type` la rechaza Apollo como error de validación (`GRAPHQL_VALIDATION_FAILED`), y `formatError` la convierte en `BAD_USER_INPUT`. `__typename` no es introspección y sigue respondiendo, así que CA-1 vale en cualquier entorno.
    112:- En desarrollo (`NODE_ENV=development`, el valor de `docker-compose.yml`) la introspección queda activa, para usar herramientas como el explorador del editor o un cliente GraphQL. No hay página en `GET /graphql`: un GET sin `query` responde un error `BAD_REQUEST`, que `formatError` convierte en `BAD_USER_INPUT`.
    119:- **Sugerencias (falla 31).** `graphql-js` agrega sugerencias como "Did you mean ...?" a los mensajes de validación, y así deja ver nombres del esquema aunque la introspección esté apagada. `formatError` reemplaza el mensaje de todo error de validación por el mensaje fijo de la dec. 30 en **todos** los entornos, no solo en producción, así que las sugerencias nunca llegan al cliente. CA-9 lo prueba. Como segunda barrera se activa `hideSchemaDetailsFromClientErrors: true`, que existe en 4.13.0 (comprobado en `dist/esm/externalTypes/constructor.d.ts`).
    136:- Si se supera el máximo: `context.reportError(new GraphQLError('Demasiados alias en la operación.'))`. Apollo marca los errores de validación con `GRAPHQL_VALIDATION_FAILED`, y `formatError` los convierte en `BAD_USER_INPUT` con el mensaje fijo, así que el texto de la regla no llega al cliente.
    142:- Un POST con un array de operaciones: Apollo responde 400 con `BAD_REQUEST`, sin ejecutar ninguna. El error pasa por `formatError` y sale como `BAD_USER_INPUT` (dec. 34). Se verifica junto con CSRF en la sección 7.
    146:El script del experimento con Node 26 no quedó en el repositorio. Esta verificación se reconstruye a partir de lo que registra la dec. 34: `@apollo/server` 4.13.0, el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`.
    148:**Los CA de `test:seguridad` ya cubren lo mismo.** CA-5, CA-6, CA-7, CA-12 y CA-16 corren en `npm run test:seguridad` dentro del contenedor, o sea en Node 22, en cada corrida. El script `scripts/verificar-csrf.sh` sirve para una sola cosa: confirmar la dec. 34 en Node 22 contra la app real y con peticiones HTTP reales. Se corre **después de la tarea 4.2** de `tasks.md` (el cambio de `formatError` que convierte `BAD_REQUEST` en `BAD_USER_INPUT`), que es el primer momento en que puede dar ✔, y otra vez en la verificación final. No reemplaza a los tests ni forma parte de `test:seguridad` ni de `check:security`.
    169:En los seis casos el código tiene que ser `BAD_USER_INPUT`, con el mensaje fijo de la dec. 30 y sin `stacktrace`. Si algún caso da `✘`, no se implementa encima: se anota el resultado y se revisa la dec. 34 con el grupo.
    191:- **Propuesta de CA para el 413 de `/graphql`:** un cuerpo de más de 100 KB responde en castellano, con `extensions.code` `BAD_USER_INPUT` y sin datos internos. Hoy lo responde `manejadorErrores` fuera del formato GraphQL ("request entity too large"). Implementarlo requiere un manejador de errores propio de `/graphql`, que podría cubrir también el JSON mal formado.
    192:- **Propuesta de CA para la introspección en producción (falla 25):** con `NODE_ENV` `production`, una consulta a `__schema` responde `BAD_USER_INPUT` y no devuelve el esquema.
    /app/node_modules/@apollo/server/dist/cjs/index.js
    Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N.
    ✓ • 1.33s

## Activity

    $ docker compose exec app grep -n -C 6 'isBadUserInputGraphQLError\|UserInputError\|isVariableCoercionError' node_modules/@apollo/server/dist/cjs/requestPipeline.js; docker compose exec app grep -n 'BAD_USER_INPUT\|UserInputError' node_modules/@apollo/server/dist/cjs/internalErrorClasses.js; docker compose exec app grep -n 'Variable .*got invalid value' node_modules/graphql/execution/values.js; rg -n 'BAD_USER_INPUT|code|codigo' src/graphql/seguridad.ts; (openspec instructions tasks --change crear-pedido --json | ConvertFrom-Json).template
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ docker compose exec app grep -n -C 6 'isBadUserInputGraphQLError\|UserInputError\|isVariableCoercionError' node_modules/@apollo/server/dist/cjs/requestPipeline.js; docker compose exec app grep -n 'BAD_USER_INPUT\|UserInputError' node_modules/@apollo/server/dist/cjs/internalErrorClasses.js; docker compose exec app grep -n 'Variable .*got invalid value' node_modules/graphql/execution/values.js; rg -n 'BAD_USER_INPUT|code|codigo' src/graphql/seguridad.ts; (openspec instructions tasks --change crear-pedido --json | ConvertFrom-Json).template
    13-const incrementalDeliveryPolyfill_js_1 = require("./incrementalDeliveryPolyfill.js");
    14-const HeaderMap_js_1 = require("./utils/HeaderMap.js");
    15-exports.APQ_CACHE_PREFIX = 'apq:';
    16-function computeQueryHash(query) {
    17-    return (0, utils_createhash_1.createHash)('sha256').update(query).digest('hex');
    18-}
    19:function isBadUserInputGraphQLError(error) {
    20-    return (error.nodes?.length === 1 &&
    21-        error.nodes[0].kind === graphql_1.Kind.VARIABLE_DEFINITION &&
    22-        (error.message.startsWith(`Variable "$${error.nodes[0].variable.name.value}" got invalid value `) ||
    23-            error.message.startsWith(`Variable "$${error.nodes[0].variable.name.value}" of required type `) ||
    24-            error.message.startsWith(`Variable "$${error.nodes[0].variable.name.value}" of non-null type `)));
    25-}
    --
    168-                if (!result.errors?.length) {
    169-                    throw new Error('Unexpected error: Apollo Server did not resolve an operation but execute did not return errors');
    170-                }
    171-                throw new internalErrorClasses_js_1.OperationResolutionError(result.errors[0]);
    172-            }
    173-            const resultErrors = result.errors?.map((e) => {
    174:                if (isBadUserInputGraphQLError(e) && e.extensions?.code == null) {
    175:                    return new internalErrorClasses_js_1.UserInputError(e);
    176-                }
    177-                return e;
    178-            });
    179-            if (resultErrors) {
    180-                await didEncounterErrors(resultErrors);
    181-            }
    3:exports.BadRequestError = exports.OperationResolutionError = exports.UserInputError = exports.PersistedQueryNotSupportedError = exports.PersistedQueryNotFoundError = exports.ValidationError = exports.SyntaxError = void 0;
    59:class UserInputError extends GraphQLErrorWithCode {
    61:        super(graphqlError.message, index_js_1.ApolloServerErrorCode.BAD_USER_INPUT, {
    68:exports.UserInputError = UserInputError;
    214:          `Variable "$${varName}" got invalid value ` +
    17:  BAD_USER_INPUT: 'Los datos enviados no son válidos.',
    24:type CodigoEsperado = 'UNAUTHENTICATED' | 'FORBIDDEN' | 'BAD_USER_INPUT' | 'NOT_FOUND' | 'TOO_MANY_REQUESTS';
    29:  'BAD_USER_INPUT',
    58: * con `extensions.code` UNAUTHENTICATED.
    63:      extensions: { code: 'UNAUTHENTICATED' },
    79:      extensions: { code: 'FORBIDDEN' },
    97:function esCodigoEsperado(codigo: unknown): codigo is CodigoEsperado {
    98:  return CODIGOS_ESPERADOS.some((esperado) => esperado === codigo);
    106:function errorConMensajeFijo(codigo: keyof typeof MENSAJES): GraphQLFormattedError {
    107:  return { message: MENSAJES[codigo], extensions: { code: codigo } };
    112: * - GRAPHQL_VALIDATION_FAILED se convierte en BAD_USER_INPUT.
    118:  const codigo = formattedError.extensions?.code;
    120:  if (codigo === 'GRAPHQL_VALIDATION_FAILED') {
    121:    return errorConMensajeFijo('BAD_USER_INPUT');
    123:  if (esCodigoEsperado(codigo)) {
    124:    return errorConMensajeFijo(codigo);
    # Tasks
    
    ## 1. <!-- Task Group Name -->
    
    - [ ] 1.1 <!-- Task description -->
    - [ ] 1.2 <!-- Task description -->
    
    ## 2. <!-- Task Group Name -->
    
    - [ ] 2.1 <!-- Task description -->
    - [ ] 2.2 <!-- Task description -->
    
    ✓ • 1.65s

## Assistant

Verifiqué CA-11 en el código instalado. Apollo clasifica los errores de coerción de variables como `BAD_USER_INPUT` y `formatError` ya devuelve el mensaje fijo. La comprobación de extremo a extremo depende de que `servidor-graphql` conecte ese formateador. Para CA-15 confirmé que `productos.id` es `SERIAL` y `pedido_items.producto_id` es `INTEGER`.

## Assistant

¿Aprobás ampliar CA-15 en spec.md con los IDs de texto «1.5», «2147483648» y «-2147483649», conservando los casos actuales, BAD_USER_INPUT y la ausencia de escrituras?
- Aprobar spec.md
- Dejar spec.md sin cambios

¿Aprobás aclarar en design.md el rango positivo 1–2147483647 y el recorrido de CA-11 desde la coerción de variables hasta formatError, con la dependencia de integración en servidor-graphql y sin tocar las cuatro decisiones?
- Aprobar design.md
- Dejar design.md sin cambios

¿Aprobás reordenar tasks.md en ciclos RED → GREEN por dependencia, con regresiones REST al inicio, coerción CA-11 como verificación del servidor, creación mínima, validaciones, importes, repetidos y rollback, sin forzar fallos de comportamientos ya cubiertos?
- Aprobar tasks.md
- Dejar tasks.md sin cambios

## Assistant

Verifiqué los dos puntos técnicos solicitados.

- **CA-11:** compatible con `formatError`. Apollo Server 4.13.0 clasifica los errores de coerción de variables como `BAD_USER_INPUT`, y el formateador conserva el código y aplica el mensaje fijo. La comprobación de integración depende de `servidor-graphql`.
- **CA-15:** la columna utiliza `INTEGER`. Propongo incorporar `"1.5"`, `"2147483648"` y `"-2147483649"` como identificadores inválidos.

También preparé la reorganización de `tasks.md` en ciclos pequeños RED → GREEN, preservando las regresiones REST que ya pasan, los 22 criterios y las cuatro decisiones.

**Quedan pendientes las aprobaciones manuales de `spec.md`, `design.md` y `tasks.md`**, requeridas por `openspec-update-change` antes de escribir los archivos.

No realicé modificaciones ni ejecuté todavía la validación estricta de los ajustes.

## User

Apruebo los tres ajustes propuestos.

Aplicá los cambios y validá con openspec validate crear-pedido --strict.

Mostrame el resumen de las modificaciones, el nuevo orden de las tareas y el resultado de la validación.

No implementes código, no escribas tests, no marques tasks.md ni hagas commits.

## Assistant

Voy a aplicar los tres ajustes aprobados con `openspec-update-change` y verificar que se mantengan los 22 criterios, las cuatro decisiones y todas las tareas sin marcar. Después ejecutaré la validación estricta.

## Activity

    $ $ErrorActionPreference='Stop'
        if((git branch --show-current) -ne 'feat/crear-pedido'){throw 'Rama distinta'}
        $root=(Resolve-Path openspec/changes/crear-pedido).Path
        $utf8=New-Object System.Text.UTF8Encoding($false)
        $p0=Join-Path $root 'specs/crear-pedido/spec.md'
        $a0=[IO.File]::ReadAllText($p0)
        if($a0.Replace("`r","").TrimEnd().Length -ne 6524){throw 'Revisar specs/crear-pedido/spec.md'}
        $p1=Join-Path $root 'design.md'
        $a1=[IO.File]::ReadAllText($p1)
        if($a1.Replace("`r","").TrimEnd().Length -ne 5896){throw 'Revisar design.md'}
        $p2=Join-Path $root 'tasks.md'
        $a2=[IO.File]::ReadAllText($p2)
        if($a2.Replace("`r","").TrimEnd().Length -ne 3628){throw 'Revisar tasks.md'}
        $b0=$a0.Replace("`r","").TrimEnd().Replace('- **WHEN** se envía productoId "abc", "0" o "-1"','- **WHEN** se envía productoId "abc", "0", "-1", "1.5", "2147483648" o "-2147483649"')
        if($b0.Length -ne 6560){throw 'Cambio inesperado en specs/crear-pedido/spec.md'}
        $b1=$a1.Replace("`r","").TrimEnd().Replace('Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Convertir el ID recibido a entero positivo representable por la columna antes de consultar. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.','Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Para CA-15, comprobar antes de consultar que el ID represente un entero entre 1 y 2147483647. `productos.id` es SERIAL y `pedido_items.producto_id` es INTEGER. Rechazar decimales sin truncarlos y valores fuera de rango antes de enviarlos a PostgreSQL. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.').Replace('### 6. Respuesta',(@'
        **Coerción de variables (CA-11).** GraphQL rechaza 1.5 y la cadena "2" para `Int!` antes de ejecutar el resolver o Zod. En Apollo Server 4.13.0, `isBadUserInputGraphQLError` reconoce ese error de variable y `UserInputError` le asigna `BAD_USER_INPUT`. El `formatError` de `src/graphql/seguridad.ts` ya conserva ese código y aplica el mensaje fijo. La verificación de extremo a extremo depende de que `servidor-graphql` registre el formateador en Apollo. Si falta esa integración, registrar el bloqueo en esa funcionalidad. CA-11 no requiere modificar el formateador ni capturar el error en la mutación.
        
        ### 6. Respuesta
        '@).Replace("`r",""))
        if($b1.Length -ne 6660){throw 'Cambio inesperado en design.md'}
        $b2=(@'
        # Tasks
        
        Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
        
        En cada ciclo ejecutar primero los tests y completar el verde antes de avanzar. Conservar como regresión todo caso que ya pase, sin provocar fallos artificiales. En cada rechazo de entrada de GraphQL comprobar BAD_USER_INPUT, mensaje fijo y ausencia de escrituras.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y las cuatro decisiones de design.md. Verificar que POST /graphql responda a `{ __typename }` con Query y estén disponibles Zod, los tipos generados y PostgreSQL.
        - [ ] 1.2 Registrar la línea de base de los cuatro comandos de la sección 7, incluidas las pruebas REST de pedidos y seguridad. Identificar cualquier fallo previo al ciclo RED.
        - [ ] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.
        
        ## 2. Creación mínima y coerción
        
        - [ ] 2.1 Test (rojo) CA-1. Con un producto activo, verificar que falle la creación para retirar sin sesión por falta de comportamiento de la mutación. Descartar fallos de infraestructura.
        - [ ] 2.2 Implementar (verde) CA-1. Conectar la mutación tipada con Zod y el servicio para un ítem, guardar opcionales ausentes como NULL y mapear abierto a PENDIENTE. Verificar ID, fecha, estado y ausencia de errores. Repetir CA-19 y CA-20.
        - [ ] 2.3 Verificación de integración CA-11. Enviar 1.5 y "2" mediante variables y comprobar BAD_USER_INPUT, mensaje fijo y cero escrituras. Conservar el resultado verde. Si falla antes del resolver, revisar el registro de formatError en servidor-graphql y documentar el bloqueo sin modificar otra funcionalidad.
        
        ## 3. Límites de la entrada
        
        - [ ] 3.1 Test (rojo) CA-7 y CA-8. Enviar cero y 21 renglones. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 3.2 Implementar (verde) CA-7 y CA-8. Validar de 1 a 20 ítems. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 3.3 Test (rojo) CA-9 y CA-10. Enviar cantidades negativas, 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 3.4 Implementar (verde) CA-9 y CA-10. Validar enteros de 1 a 20 por ítem. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 3.5 Test (rojo) CA-15. Enviar IDs no numéricos, no positivos, decimales y fuera de INTEGER. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 3.6 Implementar (verde) CA-15. Validar el ID positivo antes del acceso a PostgreSQL sin truncar decimales. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 4. Mesa y cliente
        
        - [ ] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 4.2 Implementar (verde) CA-2, CA-5 y CA-12. Validar el rango, guardar mesa como texto y resolver numero y cliente con los permisos vigentes. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y nombres vacíos, en blanco o de 101 caracteres. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 4.4 Implementar (verde) CA-3, CA-4, CA-13 y CA-14. Aceptar opcionales independientes, validar cliente y conservar la lectura autorizada. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 5. Productos e importes
        
        - [ ] 5.1 Test (rojo) CA-16 y CA-17. Solicitar un producto ausente junto a uno válido y un inactivo en otro pedido. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y rechazar el pedido completo ante faltantes. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 5.4 Implementar (verde) CA-21. Reutilizar calcularPrecio por producto, guardar precios unitarios y verificar subtotales 10040 y 2500 y total 12540. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 5.5 Test (rojo) CA-18 y CA-6. Probar el mismo producto con cantidades 20 y 1 y el máximo de 20 renglones de 20 unidades. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 5.6 Implementar (verde) CA-18 y CA-6. Conservar cada renglón al reconstruir desde la lectura en bloque. Verificar las dos filas repetidas, el total 52500 y el caso máximo. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 6. Atomicidad
        
        - [ ] 6.1 Test (rojo) CA-22. Simular un fallo al insertar el segundo ítem y comprobar desde otra conexión si quedan filas parciales. Restaurar la simulación al terminar. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 6.2 Implementar (verde) CA-22. Usar una conexión para lectura y escrituras, con COMMIT o ROLLBACK y liberación garantizada. Comprobar cero filas nuevas, INTERNAL_SERVER_ERROR sin detalles internos y repetir CA-21. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 7. Verificación final
        
        - [ ] 7.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
        - [ ] 7.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
        - [ ] 7.3 Ejecutar `docker compose exec app npm run check:security` y confirmar el ✔ final.
        - [ ] 7.4 Ejecutar `docker compose exec app npm run typecheck` sin errores. Resumir en el PR validación, permisos, errores, atomicidad y compatibilidad REST.
        '@).Replace("`r","")
        if($b2.Length -ne 6045){throw 'Cambio inesperado en tasks.md'}
        if($a0.Contains("`r`n")){$b0=$b0.Replace("`n","`r`n")}
        [IO.File]::WriteAllText($p0,$b0+$a0.Substring($a0.TrimEnd().Length),$utf8)
        if($a1.Contains("`r`n")){$b1=$b1.Replace("`n","`r`n")}
        [IO.File]::WriteAllText($p1,$b1+$a1.Substring($a1.TrimEnd().Length),$utf8)
        if($a2.Contains("`r`n")){$b2=$b2.Replace("`n","`r`n")}
        [IO.File]::WriteAllText($p2,$b2+$a2.Substring($a2.TrimEnd().Length),$utf8)
        openspec validate crear-pedido --strict
        Write-Output "exit=$LASTEXITCODE"
        git status -sb
        Get-Content -Raw -Encoding UTF8 $p0,$p1,$p2
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $ErrorActionPreference='Stop'
        if((git branch --show-current) -ne 'feat/crear-pedido'){throw 'Rama distinta'}
        $root=(Resolve-Path openspec/changes/crear-pedido).Path
        $utf8=New-Object System.Text.UTF8Encoding($false)
        $p0=Join-Path $root 'specs/crear-pedido/spec.md'
        $a0=[IO.File]::ReadAllText($p0)
        if($a0.Replace("`r","").TrimEnd().Length -ne 6524){throw 'Revisar specs/crear-pedido/spec.md'}
        $p1=Join-Path $root 'design.md'
        $a1=[IO.File]::ReadAllText($p1)
        if($a1.Replace("`r","").TrimEnd().Length -ne 5896){throw 'Revisar design.md'}
        $p2=Join-Path $root 'tasks.md'
        $a2=[IO.File]::ReadAllText($p2)
        if($a2.Replace("`r","").TrimEnd().Length -ne 3628){throw 'Revisar tasks.md'}
        $b0=$a0.Replace("`r","").TrimEnd().Replace('- **WHEN** se envía productoId "abc", "0" o "-1"','- **WHEN** se envía productoId "abc", "0", "-1", "1.5", "2147483648" o "-2147483649"')
        if($b0.Length -ne 6560){throw 'Cambio inesperado en specs/crear-pedido/spec.md'}
        $b1=$a1.Replace("`r","").TrimEnd().Replace('Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Convertir el ID recibido a entero positivo representable por la columna antes de consultar. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.','Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Para CA-15, comprobar antes de consultar que el ID represente un entero entre 1 y 2147483647. `productos.id` es SERIAL y `pedido_items.producto_id` es INTEGER. Rechazar decimales sin truncarlos y valores fuera de rango antes de enviarlos a PostgreSQL. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.').Replace('### 6. Respuesta',(@'
        **Coerción de variables (CA-11).** GraphQL rechaza 1.5 y la cadena "2" para `Int!` antes de ejecutar el resolver o Zod. En Apollo Server 4.13.0, `isBadUserInputGraphQLError` reconoce ese error de variable y `UserInputError` le asigna `BAD_USER_INPUT`. El `formatError` de `src/graphql/seguridad.ts` ya conserva ese código y aplica el mensaje fijo. La verificación de extremo a extremo depende de que `servidor-graphql` registre el formateador en Apollo. Si falta esa integración, registrar el bloqueo en esa funcionalidad. CA-11 no requiere modificar el formateador ni capturar el error en la mutación.
        
        ### 6. Respuesta
        '@).Replace("`r",""))
        if($b1.Length -ne 6660){throw 'Cambio inesperado en design.md'}
        $b2=(@'
        # Tasks
        
        Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
        
        En cada ciclo ejecutar primero los tests y completar el verde antes de avanzar. Conservar como regresión todo caso que ya pase, sin provocar fallos artificiales. En cada rechazo de entrada de GraphQL comprobar BAD_USER_INPUT, mensaje fijo y ausencia de escrituras.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y las cuatro decisiones de design.md. Verificar que POST /graphql responda a `{ __typename }` con Query y estén disponibles Zod, los tipos generados y PostgreSQL.
        - [ ] 1.2 Registrar la línea de base de los cuatro comandos de la sección 7, incluidas las pruebas REST de pedidos y seguridad. Identificar cualquier fallo previo al ciclo RED.
        - [ ] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.
        
        ## 2. Creación mínima y coerción
        
        - [ ] 2.1 Test (rojo) CA-1. Con un producto activo, verificar que falle la creación para retirar sin sesión por falta de comportamiento de la mutación. Descartar fallos de infraestructura.
        - [ ] 2.2 Implementar (verde) CA-1. Conectar la mutación tipada con Zod y el servicio para un ítem, guardar opcionales ausentes como NULL y mapear abierto a PENDIENTE. Verificar ID, fecha, estado y ausencia de errores. Repetir CA-19 y CA-20.
        - [ ] 2.3 Verificación de integración CA-11. Enviar 1.5 y "2" mediante variables y comprobar BAD_USER_INPUT, mensaje fijo y cero escrituras. Conservar el resultado verde. Si falla antes del resolver, revisar el registro de formatError en servidor-graphql y documentar el bloqueo sin modificar otra funcionalidad.
        
        ## 3. Límites de la entrada
        
        - [ ] 3.1 Test (rojo) CA-7 y CA-8. Enviar cero y 21 renglones. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 3.2 Implementar (verde) CA-7 y CA-8. Validar de 1 a 20 ítems. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 3.3 Test (rojo) CA-9 y CA-10. Enviar cantidades negativas, 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 3.4 Implementar (verde) CA-9 y CA-10. Validar enteros de 1 a 20 por ítem. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 3.5 Test (rojo) CA-15. Enviar IDs no numéricos, no positivos, decimales y fuera de INTEGER. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 3.6 Implementar (verde) CA-15. Validar el ID positivo antes del acceso a PostgreSQL sin truncar decimales. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 4. Mesa y cliente
        
        - [ ] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 4.2 Implementar (verde) CA-2, CA-5 y CA-12. Validar el rango, guardar mesa como texto y resolver numero y cliente con los permisos vigentes. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y nombres vacíos, en blanco o de 101 caracteres. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 4.4 Implementar (verde) CA-3, CA-4, CA-13 y CA-14. Aceptar opcionales independientes, validar cliente y conservar la lectura autorizada. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 5. Productos e importes
        
        - [ ] 5.1 Test (rojo) CA-16 y CA-17. Solicitar un producto ausente junto a uno válido y un inactivo en otro pedido. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y rechazar el pedido completo ante faltantes. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 5.4 Implementar (verde) CA-21. Reutilizar calcularPrecio por producto, guardar precios unitarios y verificar subtotales 10040 y 2500 y total 12540. Confirmar que pasen los casos anteriores y los del ciclo.
        - [ ] 5.5 Test (rojo) CA-18 y CA-6. Probar el mismo producto con cantidades 20 y 1 y el máximo de 20 renglones de 20 unidades. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 5.6 Implementar (verde) CA-18 y CA-6. Conservar cada renglón al reconstruir desde la lectura en bloque. Verificar las dos filas repetidas, el total 52500 y el caso máximo. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 6. Atomicidad
        
        - [ ] 6.1 Test (rojo) CA-22. Simular un fallo al insertar el segundo ítem y comprobar desde otra conexión si quedan filas parciales. Restaurar la simulación al terminar. Verificar el fallo del comportamiento pendiente con npm test.
        - [ ] 6.2 Implementar (verde) CA-22. Usar una conexión para lectura y escrituras, con COMMIT o ROLLBACK y liberación garantizada. Comprobar cero filas nuevas, INTERNAL_SERVER_ERROR sin detalles internos y repetir CA-21. Confirmar que pasen los casos anteriores y los del ciclo.
        
        ## 7. Verificación final
        
        - [ ] 7.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
        - [ ] 7.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
        - [ ] 7.3 Ejecutar `docker compose exec app npm run check:security` y confirmar el ✔ final.
        - [ ] 7.4 Ejecutar `docker compose exec app npm run typecheck` sin errores. Resumir en el PR validación, permisos, errores, atomicidad y compatibilidad REST.
        '@).Replace("`r","")
        if($b2.Length -ne 6045){throw 'Cambio inesperado en tasks.md'}
        if($a0.Contains("`r`n")){$b0=$b0.Replace("`n","`r`n")}
        [IO.File]::WriteAllText($p0,$b0+$a0.Substring($a0.TrimEnd().Length),$utf8)
        if($a1.Contains("`r`n")){$b1=$b1.Replace("`n","`r`n")}
        [IO.File]::WriteAllText($p1,$b1+$a1.Substring($a1.TrimEnd().Length),$utf8)
        if($a2.Contains("`r`n")){$b2=$b2.Replace("`n","`r`n")}
        [IO.File]::WriteAllText($p2,$b2+$a2.Substring($a2.TrimEnd().Length),$utf8)
        openspec validate crear-pedido --strict
        Write-Output "exit=$LASTEXITCODE"
        git status -sb
        Get-Content -Raw -Encoding UTF8 $p0,$p1,$p2
    Change 'crear-pedido' is valid
    exit=0
    ## feat/crear-pedido
    ?? openspec/changes/crear-pedido/
    # Spec Delta
    
    ## Purpose
    
    Permitir a cualquier visitante crear un pedido para una mesa o para retirar, con importes calculados por el servidor y persistencia completa.
    
    ## ADDED Requirements
    
    ### Requirement: Creación pública
    
    El sistema SHALL permitir crearPedido sin exigir sesión ni rol, con mesa y cliente opcionales.
    
    #### Scenario: CA-1 retiro sin sesión
    
    - **GIVEN** un visitante y un producto activo
    - **WHEN** envía solo un ítem de cantidad 1
    - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    
    #### Scenario: CA-2 mesa sin cliente
    
    - **GIVEN** un pedido válido
    - **WHEN** se indica mesaId 1 sin cliente
    - **THEN** mesa.numero es 1, se guarda la mesa como texto y cliente queda en NULL.
    
    #### Scenario: CA-3 cliente sin mesa
    
    - **GIVEN** una sesión ADMIN y un nombre de 100 caracteres
    - **WHEN** envía ese cliente sin mesa con un ítem válido
    - **THEN** el pedido se crea con mesa null y devuelve el nombre completo.
    
    #### Scenario: CA-4 opcionales nulos
    
    - **GIVEN** un pedido válido sin sesión
    - **WHEN** se envían mesaId y cliente explícitamente null
    - **THEN** se crea un pedido para retirar sin cliente ni errores.
    
    #### Scenario: CA-5 límite superior de mesa y privacidad
    
    - **GIVEN** un visitante sin sesión
    - **WHEN** envía mesaId 20 y cliente Ana y solicita ambos campos
    - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    
    ### Requirement: Validación de la entrada
    
    El sistema SHALL validar con Zod los datos que llegan al resolver y rechazar entradas inválidas sin crear pedidos.
    
    #### Scenario: CA-6 veinte ítems y cantidades máximas
    
    - **GIVEN** 20 productos activos
    - **WHEN** se envían 20 renglones con cantidad 20 cada uno
    - **THEN** se crean 20 renglones con 20 unidades cada uno.
    
    #### Scenario: CA-7 lista vacía
    
    - **GIVEN** un visitante
    - **WHEN** se envía items vacío
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-8 exceso de renglones
    
    - **GIVEN** 21 renglones válidos
    - **WHEN** se envían juntos
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-9 cantidad inferior al mínimo
    
    - **GIVEN** un producto activo
    - **WHEN** se envía cantidad 0 o negativa
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-10 cantidad superior al máximo
    
    - **GIVEN** un producto activo
    - **WHEN** se envía cantidad 21
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-11 cantidad no entera
    
    - **GIVEN** una operación con variables
    - **WHEN** se envía cantidad 1.5 o la cadena "2" en el lugar de un Int
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-12 mesa inexistente
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se indica mesaId 0 o 21
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-13 cliente vacío
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se envía cliente vacío o compuesto solo por espacios
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-14 cliente demasiado largo
    
    - **GIVEN** un pedido válido en los demás campos
    - **WHEN** se envía un cliente de 101 caracteres
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-15 identificador inválido
    
    - **GIVEN** un ítem de cantidad 1
    - **WHEN** se envía productoId "abc", "0", "-1", "1.5", "2147483648" o "-2147483649"
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    ### Requirement: Disponibilidad y renglones
    
    El sistema SHALL aceptar solo productos activos y conservar los renglones repetidos, con cantidades independientes.
    
    #### Scenario: CA-16 producto inexistente
    
    - **GIVEN** un renglón válido y otro con un ID ausente
    - **WHEN** se solicita el pedido completo
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-17 producto inactivo
    
    - **GIVEN** un producto retirado del catálogo
    - **WHEN** se solicita una unidad de ese producto
    - **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.
    
    #### Scenario: CA-18 producto repetido
    
    - **GIVEN** un muffin activo de 2500 pesos
    - **WHEN** se envían dos renglones del mismo ID con cantidades 20 y 1
    - **THEN** se guardan y devuelven dos renglones con esas cantidades, subtotales 50000 y 2500 y total 52500.
    
    ### Requirement: Compatibilidad REST transitoria
    
    El sistema SHALL preservar el contrato de POST /api/pedidos hasta completar la migración general.
    
    #### Scenario: CA-19 límite previo de REST
    
    - **GIVEN** una petición REST válida con mesa y cliente
    - **WHEN** se solicitan 100 unidades de un producto activo
    - **THEN** REST devuelve HTTP 201 y conserva la cantidad y el total calculado.
    
    #### Scenario: CA-20 obligatoriedad previa de REST
    
    - **GIVEN** una petición REST con ítems válidos
    - **WHEN** se omite mesa o se omite cliente
    - **THEN** REST devuelve HTTP 400 sin crear filas y mantiene su formato de error HTTP.
    
    ### Requirement: Cálculo y persistencia atómica
    
    El sistema SHALL usar calcularPrecio y confirmar la cabecera y sus ítems en una única transacción o revertir todas las escrituras.
    
    #### Scenario: CA-21 confirmación e importes
    
    - **GIVEN** Espresso Pocillo Brasil a 5020 pesos y muffin a 2500
    - **WHEN** se piden dos cafés y un muffin
    - **THEN** los subtotales son 10040 y 2500 y el total es 12540. Otra conexión ve una cabecera y dos ítems asociados con precios unitarios 5020 y 2500.
    
    #### Scenario: CA-22 rollback ante fallo de escritura
    
    - **GIVEN** dos renglones válidos y un fallo inesperado simulado al insertar el segundo
    - **WHEN** se ejecuta crearPedido
    - **THEN** se revierte la transacción, otra conexión no encuentra cabecera ni ítems nuevos y se recibe extensions.code = INTERNAL_SERVER_ERROR con «Error interno.» sin SQL ni trazas.
    
    # Design
    
    ## Context
    
    `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    
    ## Goals / Non-Goals
    
    Resolver la creación pública con el SDL vigente. Mantener la lógica de negocio en el servicio y las reglas de acceso en los campos sensibles. Quedan fuera los listados, la implementación de nuevas consultas, los cambios de estado, el stock y las modificaciones del frontend.
    
    ### Fragmento SDL vigente
    
    Extracto de `src/graphql/schema.graphql`. Se muestra únicamente el campo pertinente de Mutation. Producto se referencia desde el esquema existente.
    
    ```graphql
    input ItemPedidoInput {
      productoId: ID!
      cantidad: Int!                  # entero entre 1 y 20
    }
    
    input NuevoPedidoInput {
      mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
      cliente: String                 # 1 a 100 caracteres
      items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
    }
    
    enum EstadoPedido {
      PENDIENTE
      EN_PREPARACION
      LISTO
      ENTREGADO
      CANCELADO
    }
    
    type Pedido {
      id: ID!
      mesa: Mesa                      # null = para retirar en la barra
      cliente: String                 # solo BARISTA, MOZO, ADMIN
      estado: EstadoPedido!
      items: [ItemPedido!]!
      total: Int!
      creadoEn: String!
    }
    
    type ItemPedido {
      producto: Producto!
      cantidad: Int!
      subtotal: Int!
    }
    
    type Mesa {
      numero: Int!
      pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    }
    
    type Mutation {
      crearPedido(input: NuevoPedidoInput!): Pedido!
    }
    ```
    
    ## Decisions
    
    Las decisiones 1 a 4 fueron acordadas para este cambio y se documentan para su revisión en el PR.
    
    ### 1. Productos activos (CA-16 y CA-17)
    
    Consultar en bloque los identificadores distintos mediante SQL parametrizado con la condición de activo. Si falta alguno, rechazar todo el pedido. Dar la misma respuesta para ausentes e inactivos evita aceptar productos retirados del menú.
    
    ### 2. Renglones repetidos (CA-18)
    
    Conservar cada posición de la entrada y validar la cantidad por separado. La deduplicación solo optimiza la lectura de productos. Agrupar al persistir alteraría el número de ítems y podría sumar más de 20 unidades en un renglón.
    
    ### 3. Compatibilidad REST transitoria (CA-19 y CA-20)
    
    Hasta completar la migración general, conservar la entrada REST de `pedidos.crear`, sus errores HTTP, sus controles CSRF y sus límites. Separar las validaciones por canal y compartir el cálculo y la persistencia. La vía GraphQL exige productos activos y cantidades de 1 a 20. Nunca elegir la política mediante un campo controlado por el cliente. Aplicar globalmente las nuevas reglas rompería el contrato anterior.
    
    ### 4. Persistencia atómica (CA-21 y CA-22)
    
    Usar un único cliente de `db.pool` para BEGIN, lectura de productos, inserción de cabecera e ítems y COMMIT. Preparar la respuesta con las filas devueltas y los productos ya leídos. Evitar que una lectura en otra conexión intente ver datos sin confirmar. Ante un error antes de confirmar, ejecutar ROLLBACK y liberar el cliente en todos los caminos. Validar antes de escribir por sí solo no cubre un fallo en la segunda inserción.
    
    ### 5. Validación y errores
    
    GraphQL valida la estructura y los escalares antes del resolver. Validar con Zod en la mutación, con tipos generados y sin `any`. Admitir omisión o null para ambos campos opcionales. Mesa entera de 1 a 20 según constante, sin buscar una tabla de mesas. Guardar el número como texto y devolverlo como `Mesa.numero`. Sin mesa, guardar NULL para retiro. Para cliente presente conservar el límite de 1 a 100 caracteres y rechazar contenido solo en blanco.
    
    Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Para CA-15, comprobar antes de consultar que el ID represente un entero entre 1 y 2147483647. `productos.id` es SERIAL y `pedido_items.producto_id` es INTEGER. Rechazar decimales sin truncarlos y valores fuera de rango antes de enviarlos a PostgreSQL. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.
    
    Traducir errores de validación y referencias inválidas a `BAD_USER_INPUT` con «Los datos enviados no son válidos.». Usar el formateador común para errores previos al resolver y fallos inesperados (decisiones 30, 31 y 34). Una falla inesperada de escritura devuelve `INTERNAL_SERVER_ERROR` con «Error interno.». Nunca exponer SQL, trazas, datos de entrada ni detalles de Zod.
    
    **Coerción de variables (CA-11).** GraphQL rechaza 1.5 y la cadena "2" para `Int!` antes de ejecutar el resolver o Zod. En Apollo Server 4.13.0, `isBadUserInputGraphQLError` reconoce ese error de variable y `UserInputError` le asigna `BAD_USER_INPUT`. El `formatError` de `src/graphql/seguridad.ts` ya conserva ese código y aplica el mensaje fijo. La verificación de extremo a extremo depende de que `servidor-graphql` registre el formateador en Apollo. Si falta esa integración, registrar el bloqueo en esa funcionalidad. CA-11 no requiere modificar el formateador ni capturar el error en la mutación.
    
    ### 6. Respuesta y permisos
    
    Cada precio unitario sale de `calcularPrecio(producto)`. Guardarlo en pedido_items, multiplicarlo por cantidad y sumar subtotales en pesos. Mapear abierto a PENDIENTE (decisión 14). Devolver ID y fecha de la fila creada. Resolver los productos desde la lectura en bloque, sin consultas por renglón.
    
    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    
    ## Risks / Trade-offs
    
    - Servidor, Zod o tipos ausentes → verificar antes del ciclo RED. Un error de infraestructura no demuestra el fallo de un criterio.
    - Transacciones con conexiones diferentes → verificar desde otra conexión que un fallo tardío no deja filas. Usar datos aislados y retirar la simulación del fallo.
    - Diferencias entre REST y GraphQL → cubrir ambos contratos mientras convivan.
    
    ## Migration Plan
    
    No se requieren cambios de tablas. Integrar la mutación después de aprobar el cambio y disponer de las dependencias. Para revertir, retirar el registro de la mutación y restaurar el servicio anterior preservando los pedidos confirmados.
    
    # Tasks
    
    Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    
    En cada ciclo ejecutar primero los tests y completar el verde antes de avanzar. Conservar como regresión todo caso que ya pase, sin provocar fallos artificiales. En cada rechazo de entrada de GraphQL comprobar BAD_USER_INPUT, mensaje fijo y ausencia de escrituras.
    
    ## 1. Preparación
    
    - [ ] 1.1 Confirmar en el PR la aprobación de la especificación y las cuatro decisiones de design.md. Verificar que POST /graphql responda a `{ __typename }` con Query y estén disponibles Zod, los tipos generados y PostgreSQL.
    - [ ] 1.2 Registrar la línea de base de los cuatro comandos de la sección 7, incluidas las pruebas REST de pedidos y seguridad. Identificar cualquier fallo previo al ciclo RED.
    - [ ] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.
    
    ## 2. Creación mínima y coerción
    
    - [ ] 2.1 Test (rojo) CA-1. Con un producto activo, verificar que falle la creación para retirar sin sesión por falta de comportamiento de la mutación. Descartar fallos de infraestructura.
    - [ ] 2.2 Implementar (verde) CA-1. Conectar la mutación tipada con Zod y el servicio para un ítem, guardar opcionales ausentes como NULL y mapear abierto a PENDIENTE. Verificar ID, fecha, estado y ausencia de errores. Repetir CA-19 y CA-20.
    - [ ] 2.3 Verificación de integración CA-11. Enviar 1.5 y "2" mediante variables y comprobar BAD_USER_INPUT, mensaje fijo y cero escrituras. Conservar el resultado verde. Si falla antes del resolver, revisar el registro de formatError en servidor-graphql y documentar el bloqueo sin modificar otra funcionalidad.
    
    ## 3. Límites de la entrada
    
    - [ ] 3.1 Test (rojo) CA-7 y CA-8. Enviar cero y 21 renglones. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 3.2 Implementar (verde) CA-7 y CA-8. Validar de 1 a 20 ítems. Confirmar que pasen los casos anteriores y los del ciclo.
    - [ ] 3.3 Test (rojo) CA-9 y CA-10. Enviar cantidades negativas, 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 3.4 Implementar (verde) CA-9 y CA-10. Validar enteros de 1 a 20 por ítem. Confirmar que pasen los casos anteriores y los del ciclo.
    - [ ] 3.5 Test (rojo) CA-15. Enviar IDs no numéricos, no positivos, decimales y fuera de INTEGER. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 3.6 Implementar (verde) CA-15. Validar el ID positivo antes del acceso a PostgreSQL sin truncar decimales. Confirmar que pasen los casos anteriores y los del ciclo.
    
    ## 4. Mesa y cliente
    
    - [ ] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 4.2 Implementar (verde) CA-2, CA-5 y CA-12. Validar el rango, guardar mesa como texto y resolver numero y cliente con los permisos vigentes. Confirmar que pasen los casos anteriores y los del ciclo.
    - [ ] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y nombres vacíos, en blanco o de 101 caracteres. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 4.4 Implementar (verde) CA-3, CA-4, CA-13 y CA-14. Aceptar opcionales independientes, validar cliente y conservar la lectura autorizada. Confirmar que pasen los casos anteriores y los del ciclo.
    
    ## 5. Productos e importes
    
    - [ ] 5.1 Test (rojo) CA-16 y CA-17. Solicitar un producto ausente junto a uno válido y un inactivo en otro pedido. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y rechazar el pedido completo ante faltantes. Confirmar que pasen los casos anteriores y los del ciclo.
    - [ ] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 5.4 Implementar (verde) CA-21. Reutilizar calcularPrecio por producto, guardar precios unitarios y verificar subtotales 10040 y 2500 y total 12540. Confirmar que pasen los casos anteriores y los del ciclo.
    - [ ] 5.5 Test (rojo) CA-18 y CA-6. Probar el mismo producto con cantidades 20 y 1 y el máximo de 20 renglones de 20 unidades. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 5.6 Implementar (verde) CA-18 y CA-6. Conservar cada renglón al reconstruir desde la lectura en bloque. Verificar las dos filas repetidas, el total 52500 y el caso máximo. Confirmar que pasen los casos anteriores y los del ciclo.
    
    ## 6. Atomicidad
    
    - [ ] 6.1 Test (rojo) CA-22. Simular un fallo al insertar el segundo ítem y comprobar desde otra conexión si quedan filas parciales. Restaurar la simulación al terminar. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 6.2 Implementar (verde) CA-22. Usar una conexión para lectura y escrituras, con COMMIT o ROLLBACK y liberación garantizada. Comprobar cero filas nuevas, INTERNAL_SERVER_ERROR sin detalles internos y repetir CA-21. Confirmar que pasen los casos anteriores y los del ciclo.
    
    ## 7. Verificación final
    
    - [ ] 7.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
    - [ ] 7.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
    - [ ] 7.3 Ejecutar `docker compose exec app npm run check:security` y confirmar el ✔ final.
    - [ ] 7.4 Ejecutar `docker compose exec app npm run typecheck` sin errores. Resumir en el PR validación, permisos, errores, atomicidad y compatibilidad REST.
    
    ✓ • 1.26s

## Assistant

## Change `crear-pedido` actualizado ✅

Se aplicaron los tres ajustes aprobados en la rama `feat/crear-pedido`.

### 1. Resumen de modificaciones

| Archivo | Modificaciones |
|---|---|
| [spec.md](openspec/changes/crear-pedido/specs/crear-pedido/spec.md) | Ampliación de CA-15 con identificadores decimales y fuera del rango de PostgreSQL. |
| [design.md](openspec/changes/crear-pedido/design.md) | Documentación del rango de identificadores y del tratamiento de errores de coerción de CA-11. |
| [tasks.md](openspec/changes/crear-pedido/tasks.md) | Reorganización en ciclos pequeños RED → GREEN, respetando dependencias y regresiones existentes. |

`proposal.md` permanece sin modificaciones.

### 2. Nuevo orden de las tareas

| Sección | Funcionalidad | Criterios | Tareas |
|---|---|---|---:|
| 1 | Preparación y regresión REST | CA-19, CA-20 | 3 |
| 2 | Creación mínima y coerción | CA-1, CA-11 | 3 |
| 3 | Límites de la entrada | CA-7 a CA-10, CA-15 | 6 |
| 4 | Mesa y cliente | CA-2 a CA-5, CA-12 a CA-14 | 4 |
| 5 | Productos e importes | CA-6, CA-16 a CA-18, CA-21 | 6 |
| 6 | Atomicidad y rollback | CA-22 | 2 |
| 7 | Verificación final | Suite completa | 4 |
| | **Total** | **22 criterios** | **28** |

Cada ciclo de implementación está precedido por su tarea de pruebas. Los comportamientos que ya estén en verde se conservan como regresiones, sin provocar fallos artificiales.

### 3. Ajustes de validación

**CA-15 — Identificadores inválidos**

Se conservaron los casos anteriores y se incorporaron los siguientes:

| Identificador | Motivo |
|---|---|
| `"1.5"` | Valor decimal. |
| `"2147483648"` | Supera el máximo de `INTEGER`. |
| `"-2147483649"` | Inferior al mínimo de `INTEGER`. |

Todos deben devolver `BAD_USER_INPUT` sin crear cabecera ni ítems.

**CA-11 — Coerción GraphQL**

Se documentó la compatibilidad verificada mediante inspección del código instalado de Apollo Server 4.13.0 y `formatError`.

La comprobación de extremo a extremo queda condicionada a la integración de `servidor-graphql`. No se requieren modificaciones al formateador según la revisión realizada.

### 4. Resultado de la validación

```console
$ openspec validate crear-pedido --strict
Change 'crear-pedido' is valid
```

**Código de salida 0. Validación exitosa.**

| Verificación | Resultado |
|---|---|
| Criterios de aceptación conservados | 22/22 |
| Decisiones propuestas conservadas | 4/4 |
| Tareas completadas | 0/28 |
| Validación estricta | ✅ Aprobada |

### 5. Integridad del proyecto

- Sin implementación de código.
- Sin escritura de tests.
- Sin modificaciones a otros changes, `decisiones.md` ni al esquema.
- Sin tareas marcadas.
- Sin commits.

**El change `crear-pedido` está listo para el PR de especificación.**
