# Codex conversation

## User

Creá el change consulta-pedido en la rama feat/consulta-pedido (TP final Cafetería Origen, GraphQL), utilizando openspec-propose.

Leé AGENTS.md, decisiones.md, openspec/config.yaml y src/graphql/schema.graphql antes de hacer nada. Revisá el servicio de pedidos, los tests existentes y el change autorizacion-rol.

Alcance: funcionalidad 5 de la consigna.

Consulta pública pedido(id), sin sesión obligatoria.

Devolver el estado, los ítems y el total del pedido.

Respetar la privacidad de Pedido.cliente y la autorización de campos anidados.

Contemplar identificadores inválidos y pedidos inexistentes según el SDL y las decisiones del equipo.

Utilizar consultas SQL parametrizadas.

Mantener la compatibilidad REST durante la migración.Generá proposal.md, design.md, spec.md y tasks.md. Incluí el fragmento SDL, los casos de error, los criterios CA-N y las tareas organizadas en ciclos RED → GREEN.

Si encontrás decisiones pendientes o contradicciones, consultame antes de resolverlas.

Validá con openspec validate consulta-pedido --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no instales dependencias, no modifiques otros changes ni hagas commits.

## Assistant

Voy a leer los cuatro archivos indicados y después usaré `openspec-propose` para preparar el cambio. Si encuentro decisiones pendientes, te las consulto antes de avanzar.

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
    ✓ • 87ms

## Activity

    $ Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-propose/SKILL.md; git status -sb; git branch --list; rg --files | Select-String 'pedido|autorizacion-rol|consigna|test.*graphql|esquema.sql'; Get-Command openspec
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
    ## feat/consulta-pedido
      dev
      feat/catalogo-productos
      feat/catalogo-productos-impl
    * feat/consulta-pedido
      feat/crear-pedido
      master
      tp-final-graphql
    
    tests\pedidos.test.ts
    docker\initdb\01-esquema.sql
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md
    src\services\pedidos.service.ts
    src\graphql\resolvers\pedido.ts
    src\routes\pedidos.routes.ts
    openspec\changes\autorizacion-rol\tasks.md
    openspec\changes\crear-pedido\tasks.md
    openspec\changes\autorizacion-rol\design.md
    openspec\changes\autorizacion-rol\proposal.md
    openspec\changes\crear-pedido\design.md
    openspec\changes\crear-pedido\proposal.md
    openspec\changes\autorizacion-rol\specs\autorizacion\spec.md
    openspec\changes\crear-pedido\specs\crear-pedido\spec.md
    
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
    
    
    
    ✓ • 266ms

## Activity

    $ openspec list --json; openspec instructions create --json; Get-Content -Encoding UTF8 src/graphql/resolvers/pedido.ts; rg -n 'pedido\(|inexistente|inválido|cliente.*null|Mesa.pedidos' openspec/changes/autorizacion-rol/specs docs; rg -n 'function|SELECT|subtotal|precio|WHERE' src/services/pedidos.service.ts; rg 'it\(|test\(' tests/pedidos.test.ts; rg -n 'pedido\(' tests; rg 'SERIAL|pedido_id' docker/initdb/01-esquema.sql
    {
      "changes": [
        {
          "name": "crear-pedido",
          "completedTasks": 0,
          "totalTasks": 28,
          "lastModified": "2026-12-14T18:06:22.168Z",
          "status": "in-progress"
        },
        {
          "name": "cliente-graphql",
          "completedTasks": 0,
          "totalTasks": 9,
          "lastModified": "2026-12-14T18:06:22.164Z",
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
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.\n",
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:37:    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:44:    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:51:    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:63:    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:68:    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión: Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". | Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:70:    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:399:    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:406:    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:413:    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:425:    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:430:    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión: Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". | Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:432:    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:649:      pedido(id: ID!): Pedido                           # consultable sin login
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:1308:    tests/productos.test.ts:78:  test('GET /api/productos/:id inexistente devuelve 404', async () => {
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:1625:      test('GET /api/productos/:id inexistente devuelve 404', async () => {
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:1989:        Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2038:        Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2230:        #### Scenario: CA-18 ID inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2388:        #### Scenario: CA-18 ID inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2453:    Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2598:    #### Scenario: CA-18 ID inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2759:- `producto(id)` devuelve `null` sin errores para productos inexistentes o inactivos.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2792:- CA-22: IDs inválidos devuelven null sin errores y sin consultar la base, preservando la validación existente de obtener(id).
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2822:    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2829:    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2836:    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2848:    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2853:    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión: Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". | Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:2855:    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3225:    Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3424:    #### Scenario: CA-18 ID inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3533:        $new=$oldproposal.Replace("`r","").Replace('- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.','- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas. Tratar el filtro nulo y los campos nulos como omitidos.').Replace('- Consultar por ID y devolver `null` ante productos ausentes o inactivos.','- Consultar por ID y devolver `null` ante productos ausentes o inactivos. Para IDs inválidos, devolver `null` sin errores ni acceso a la base.').Replace('La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.','La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Se preservan el esquema GraphQL, el frontend y las dependencias actuales.').TrimEnd()
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3558:        #### Scenario: CA-22 ID inválido sin acceso a la base
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3573:        $new=$oldtasks.Replace("`r","").Replace('- [ ] 1.2 Registrar en el PR los resultados iniciales de los tres comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.','- [ ] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.').Replace('- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8 y CA-20. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.','- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.').Replace('- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Comprobar que pasen los nueve tests de 2.1 y se conserve el listado REST.','- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.').Replace('- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19 y CA-21. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.','- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.').Replace('- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Verificar los cinco criterios de 4.1 y el comportamiento REST previo.','- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Para CA-22, preservar la validación de obtener antes de consultar la base. Verificar los seis criterios de 4.1 y el comportamiento REST previo.').Replace('- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 21 criterios y la suite funcional en verde.','- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.').TrimEnd()+"`n"+'- [ ] 5.4 Ejecutar `docker compose exec app npm run typecheck` y verificar que TypeScript termine sin errores.'.TrimEnd()
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3606:        $new=$oldproposal.Replace("`r","").Replace('- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas.','- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas. Tratar el filtro nulo y los campos nulos como omitidos.').Replace('- Consultar por ID y devolver `null` ante productos ausentes o inactivos.','- Consultar por ID y devolver `null` ante productos ausentes o inactivos. Para IDs inválidos, devolver `null` sin errores ni acceso a la base.').Replace('La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. Se preservan el contrato REST, el esquema GraphQL, el frontend y las dependencias actuales.','La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Se preservan el esquema GraphQL, el frontend y las dependencias actuales.').TrimEnd()
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3631:        #### Scenario: CA-22 ID inválido sin acceso a la base
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3646:        $new=$oldtasks.Replace("`r","").Replace('- [ ] 1.2 Registrar en el PR los resultados iniciales de los tres comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.','- [ ] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.').Replace('- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8 y CA-20. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.','- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.').Replace('- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Comprobar que pasen los nueve tests de 2.1 y se conserve el listado REST.','- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.').Replace('- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19 y CA-21. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.','- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.').Replace('- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Verificar los cinco criterios de 4.1 y el comportamiento REST previo.','- [ ] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Para CA-22, preservar la validación de obtener antes de consultar la base. Verificar los seis criterios de 4.1 y el comportamiento REST previo.').Replace('- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 21 criterios y la suite funcional en verde.','- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.').TrimEnd()+"`n"+'- [ ] 5.4 Ejecutar `docker compose exec app npm run typecheck` y verificar que TypeScript termine sin errores.'.TrimEnd()
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3701:    Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3734:    - Consultar por ID y devolver `null` ante productos ausentes o inactivos. Para IDs inválidos, devolver `null` sin errores ni acceso a la base.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3772:    - [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3910:    #### Scenario: CA-18 ID inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3922:    #### Scenario: CA-22 ID inválido sin acceso a la base
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:3963:- **CA-22:** IDs inválidos devuelven `null` sin errores y sin consultar la base de datos.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4066:    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4073:    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4080:    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4092:    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4097:    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión: Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". | Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4099:    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4132:    - [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4277:        # Subtest: un usuario inexistente es rechazado
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4278:        ok 4 - un usuario inexistente es rechazado
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4352:    # Subtest: Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4353:    ok 10 - Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4510:        # Subtest: GET /api/productos/:id inexistente devuelve 404
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:4511:        ok 9 - GET /api/productos/:id inexistente devuelve 404
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5225:- Mesa o producto inexistente devuelve BAD_USER_INPUT.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5288:    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5295:    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5302:    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5314:    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5319:    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión: Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". | Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5321:    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5538:      pedido(id: ID!): Pedido                           # consultable sin login
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5849:    $ Get-Content -Encoding UTF8 src/services/pedidos.service.ts,tests/pedidos.test.ts; rg -n 'mesa|cliente|pedido_id|producto_id|cantidad|estado' docker/initdb/01-esquema.sql; rg -n 'crearPedido|Pedido.cliente|CA-10|Mesa.pedidos' openspec/changes/autorizacion-rol; rg --no-filename '^## ' openspec/changes/catalogo-productos; rg -n 'pedido|cantidad' tests/seguridad.test.ts
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:5855:    $ Get-Content -Encoding UTF8 src/services/pedidos.service.ts,tests/pedidos.test.ts; rg -n 'mesa|cliente|pedido_id|producto_id|cantidad|estado' docker/initdb/01-esquema.sql; rg -n 'crearPedido|Pedido.cliente|CA-10|Mesa.pedidos' openspec/changes/autorizacion-rol; rg --no-filename '^## ' openspec/changes/catalogo-productos; rg -n 'pedido|cantidad' tests/seguridad.test.ts
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6173:    openspec/changes/autorizacion-rol\tasks.md:23:  - `Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE`
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6179:    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:45:El campo `Pedido.cliente` SHALL devolver su valor solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN. Sin sesión, o con otro rol, MUST devolver `null` sin agregar errores, para que `pedido(id)` siga siendo público (dec. 2).
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6183:    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:131:### Requirement: Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6184:    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:132:El campo `Mesa.pedidos` SHALL devolver resultados solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN, también cuando se llega a él desde `pedido(id)`, que es público (dec. 28). Sin sesión: `UNAUTHENTICATED`. Con otro rol: `FORBIDDEN`. En ambos casos no MUST incluirse ningún pedido de la mesa.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6185:    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:134:#### Scenario: CA-17 rechaza Mesa.pedidos sin sesión con UNAUTHENTICATED
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6186:    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:141:#### Scenario: CA-18 rechaza Mesa.pedidos con rol CLIENTE con FORBIDDEN
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6187:    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:148:#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6189:    openspec/changes/autorizacion-rol\proposal.md:15:  - **BARISTA, MOZO y ADMIN:** `pedidos`, `Mesa.pedidos` (dec. 28) y el campo `Pedido.cliente` (dec. 2).
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6190:    openspec/changes/autorizacion-rol\design.md:34:- `tieneRol(ctx, ...roles)`: devuelve `true` o `false` sin lanzar nada. Sirve para campos que se ocultan sin error, como `Pedido.cliente`, que devuelve `null` sin permiso.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6191:    openspec/changes/autorizacion-rol\design.md:86:- [`Mesa.pedidos` es `[Pedido!]!`: su error sube hasta `Pedido.mesa`, que es nullable, así que `mesa` llega en `null`] → es el comportamiento esperado, y se documenta para que no se lea como un bug.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6227:    395:        `Se creó un pedido con total inválido (${res.body.total}).`
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6236:- Rechazar con BAD_USER_INPUT igual que un producto inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6267:    - **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6357:    70:  cliente: string | null;
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6553:        - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6590:        - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6644:    - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6709:Creé `proposal.md`. En el diseño voy a distinguir la creación pública del pedido de los permisos para leer `Pedido.cliente` y `Mesa.pedidos`, que siguen sujetos a `autorizacion-rol`.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6718:        `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6806:        Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6830:        `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6918:        Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6951:    - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:6994:        - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7011:        - **WHEN** se envían mesaId y cliente explícitamente null
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7018:        - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7060:        #### Scenario: CA-12 mesa inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7078:        #### Scenario: CA-15 identificador inválido
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7088:        #### Scenario: CA-16 producto inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7162:        - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7179:        - **WHEN** se envían mesaId y cliente explícitamente null
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7186:        - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7228:        #### Scenario: CA-12 mesa inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7246:        #### Scenario: CA-15 identificador inválido
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7256:        #### Scenario: CA-16 producto inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7328:    `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7416:    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7444:    - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7461:    - **WHEN** se envían mesaId y cliente explícitamente null
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7468:    - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7510:    #### Scenario: CA-12 mesa inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7528:    #### Scenario: CA-15 identificador inválido
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7538:    #### Scenario: CA-16 producto inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7610:        - [ ] 2.3 CA-12, CA-13, CA-14 y CA-15. Probar mesa, cliente e ID inválidos y verificar en npm test el rechazo esperado sin filas nuevas.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7651:        - [ ] 2.3 CA-12, CA-13, CA-14 y CA-15. Probar mesa, cliente e ID inválidos y verificar en npm test el rechazo esperado sin filas nuevas.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7730:| Rechazar productos inexistentes o inactivos con `BAD_USER_INPUT`. | CA-16 y CA-17 |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7810:    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7817:    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7824:    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7836:    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7841:    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión: Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". | Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:7843:    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8174:    `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8262:    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8283:    - Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8313:    - [ ] 2.3 CA-12, CA-13, CA-14 y CA-15. Probar mesa, cliente e ID inválidos y verificar en npm test el rechazo esperado sin filas nuevas.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8347:    - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8364:    - **WHEN** se envían mesaId y cliente explícitamente null
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8371:    - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8413:    #### Scenario: CA-12 mesa inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8431:    #### Scenario: CA-15 identificador inválido
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8441:    #### Scenario: CA-16 producto inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8664:- **CA-15:** la columna utiliza `INTEGER`. Propongo incorporar `"1.5"`, `"2147483648"` y `"-2147483649"` como identificadores inválidos.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8889:    - **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8906:    - **WHEN** se envían mesaId y cliente explícitamente null
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8913:    - **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8955:    #### Scenario: CA-12 mesa inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8973:    #### Scenario: CA-15 identificador inválido
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:8983:    #### Scenario: CA-16 producto inexistente
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9037:    `src/services/pedidos.service.ts` valida mesa y cliente obligatorios, acepta cantidades hasta 100, busca cada producto por separado y escribe con llamadas independientes a `db.query`. Las columnas mesa y cliente admiten NULL. El servicio ya calcula precios y guarda el estado abierto. Las pruebas de pedidos cubren totales y operaciones REST. Las de seguridad comprueban cantidades inválidas, ID inexistente y CSRF.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9127:    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9229:**CA-15 — Identificadores inválidos**
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:25:● El rojo previo solo afectaba al test: al importar algo inexistente con tsx, da
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:209:  ok 9 - Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN:
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:45:El campo `Pedido.cliente` SHALL devolver su valor solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN. Sin sesión, o con otro rol, MUST devolver `null` sin agregar errores, para que `pedido(id)` siga siendo público (dec. 2).
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:50:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:51:- **THEN** `cliente` es `null`
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:57:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:58:- **THEN** `cliente` es `null`
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:64:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:71:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:131:### Requirement: Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:132:El campo `Mesa.pedidos` SHALL devolver resultados solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN, también cuando se llega a él desde `pedido(id)`, que es público (dec. 28). Sin sesión: `UNAUTHENTICATED`. Con otro rol: `FORBIDDEN`. En ambos casos no MUST incluirse ningún pedido de la mesa.
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:134:#### Scenario: CA-17 rechaza Mesa.pedidos sin sesión con UNAUTHENTICATED
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:137:- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:141:#### Scenario: CA-18 rechaza Mesa.pedidos con rol CLIENTE con FORBIDDEN
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:144:- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:148:#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    openspec/changes/autorizacion-rol/specs\autorizacion\spec.md:151:- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
    48:export async function crear({
    114:    precioUnitario: number;
    126:    const precioUnitario = calcularPrecio(producto);
    131:      precioUnitario,
    136:    (acc, f) => acc + f.precioUnitario * f.cantidad,
    152:       (pedido_id, producto_id, cantidad, precio_unitario)
    158:        fila.precioUnitario,
    169:async function buscarProducto(
    173:    'SELECT * FROM productos WHERE id = $1',
    181:export async function listar(mesa?: string): Promise<Pedido[]> {
    183:  let sql = 'SELECT * FROM pedidos';
    187:    sql += ' WHERE mesa = $1';
    198:export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
    200:    'SELECT * FROM pedidos WHERE id = $1',
    207:    `SELECT pi.*, pr.nombre AS producto_nombre
    210:      WHERE pi.pedido_id = $1`,
    218:export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
    220:    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
      test('POST /api/pedidos calcula el total del pedido', async () => {
      test('el total es la suma de calcularPrecio() por cantidad', async () => {
      test('GET /api/pedidos lista los pedidos de todas las mesas', async () => {
      test('GET /api/pedidos/:id devuelve el pedido con sus items', async () => {
      test('el estado de un pedido se puede actualizar', async () => {
        id        SERIAL PRIMARY KEY,
        id               SERIAL PRIMARY KEY,
        id        SERIAL PRIMARY KEY,
        id             SERIAL PRIMARY KEY,
        pedido_id      INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
        id           SERIAL PRIMARY KEY,
    CREATE INDEX IF NOT EXISTS idx_items_pedido ON pedido_items(pedido_id);
    ✓ • 1.88s

## Activity

    $ Get-Content -Encoding UTF8 src/services/pedidos.service.ts | Select-Object -Skip 197 -First 20; rg -n 'obtenerConItems|404|cliente|params' src/routes/pedidos.routes.ts; rg -n 'pedido|Pedido' tests/autorizacion*.* src/graphql/resolvers/mesa.ts; rg -n 'inexistente|inválido|inactivo' openspec/changes/catalogo-productos/specs; rg --files tests; Get-ChildItem -Name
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
    18: *    `cantidad`, `mesa`, `cliente` ni de la lista de items.
    23:    const { mesa, cliente, items } = req.body || {};
    24:    const pedido = await pedidos.crear({ mesa, cliente, items });
    37: * las mesas (los datos de los clientes de los demás).
    53:    const id = Number(req.params.id);
    61:    const pedido = await pedidos.obtenerConItems(id);
    63:      return res.status(404).json({ error: 'Pedido no encontrado.' });
    74:    const id = Number(req.params.id);
    87:      return res.status(404).json({ error: 'Pedido no encontrado.' });
    rg: tests/autorizacion*.*: El nombre de archivo, el nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos. (os error 123)
    openspec/changes/catalogo-productos/specs\catalogo-productos\spec.md:15:- **GIVEN** los 20 productos iniciales y un inactivo
    openspec/changes/catalogo-productos/specs\catalogo-productos\spec.md:129:#### Scenario: CA-18 ID inexistente
    openspec/changes/catalogo-productos/specs\catalogo-productos\spec.md:135:#### Scenario: CA-19 producto inactivo
    openspec/changes/catalogo-productos/specs\catalogo-productos\spec.md:141:#### Scenario: CA-22 ID inválido sin acceso a la base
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
    .claude
    docker
    docs
    openspec
    scripts
    src
    tests
    uploads
    .dockerignore
    .env
    .env.example
    .gitignore
    AGENTS.md
    CLAUDE.md
    decisiones.md
    docker-compose.yml
    Dockerfile
    GUIA-PRACTICA.md
    package-lock.json
    package.json
    portada-origen.png
    README.md
    tsconfig.json
    VULNERABILIDADES.md
    ✓ • 162ms

## Activity

    $ rg -n 'pedido\(|NOT_FOUND|consulta-pedido' GUIA-PRACTICA.md README.md openspec/changes -g '*.md' | Select-Object -First 18; rg -n 'Pedido|Mesa' tests/autorizacion.test.ts; Get-Content src/routes/pedidos.routes.ts | Select-Object -Skip 49 -First 18; Get-ChildItem src/graphql/resolvers | Select-Object Name,Length
    openspec/changes\cliente-graphql\specs\cliente-graphql\spec.md:56:- **GIVEN** errores individuales con mensajes públicos válidos y `extensions.code` igual a `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND` o `TOO_MANY_REQUESTS`
    openspec/changes\cliente-graphql\specs\cliente-graphql\spec.md:66:- **GIVEN** HTTP 200 con datos parciales y dos errores con mensajes públicos válidos y `extensions.code` igual a `FORBIDDEN` y `NOT_FOUND`, en ese orden
    openspec/changes\cliente-graphql\design.md:44:Para `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` y `TOO_MANY_REQUESTS`, conservar `extensions.code` y el `message` original si es una cadena con algún carácter distinto de espacio en blanco. Si falta, es de otro tipo, está vacío o contiene solo espacios en blanco, conservar el código y usar «No se pudo completar la operación.».
    openspec/changes\autorizacion-rol\tasks.md:43:  - `Decisión 30: formatError usa el mensaje fijo de cada código esperado` (`UNAUTHENTICATED`, `FORBIDDEN`, `BAD_USER_INPUT`, `NOT_FOUND`, `TOO_MANY_REQUESTS`, con los textos de la sección 4)
    openspec/changes\autorizacion-rol\design.md:62:| `NOT_FOUND` | "El recurso no existe." |
    openspec/changes\autorizacion-rol\design.md:71:- Los errores con un código esperado (`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`) se devuelven con su código y su mensaje fijo.
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:45:El campo `Pedido.cliente` SHALL devolver su valor solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN. Sin sesión, o con otro rol, MUST devolver `null` sin agregar errores, para que `pedido(id)` siga siendo público (dec. 2).
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:50:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:57:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:64:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:71:- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:132:El campo `Mesa.pedidos` SHALL devolver resultados solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN, también cuando se llega a él desde `pedido(id)`, que es público (dec. 28). Sin sesión: `UNAUTHENTICATED`. Con otro rol: `FORBIDDEN`. En ambos casos no MUST incluirse ningún pedido de la mesa.
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:137:- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:144:- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
    openspec/changes\autorizacion-rol\specs\autorizacion\spec.md:151:- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
    147:test('Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE', () => {
    181:/** Roles que ven `Pedido.cliente` (decisión 2). */
    184:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false sin sesión', () => {
    190:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false con CLIENTE', () => {
    196:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve true con BARISTA, MOZO y ADMIN', () => {
    204:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol no lanza errores', () => {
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
      } catch (err) {
        next(err);
    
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
    
    
    ✓ • 148ms

## Assistant

El SDL admite pedido: null y no define si se agrega un error. ¿Qué respuesta querés para un ID válido inexistente?
- null sin errores, como producto(id)
- null con NOT_FOUND, siguiendo el 404 REST

Para valores aceptados por ID! que no sean enteros decimales entre 1 y 2147483647, ¿qué debe pasar antes de consultar SQL? Omitir id, enviar null o usar un tipo incompatible ya implica BAD_USER_INPUT.
- null sin errores, como producto(id)
- null con BAD_USER_INPUT, siguiendo el 400 REST

El REST devuelve el pedido completo, incluido cliente, sin sesión. ¿Cómo tratamos esa exposición durante la migración?
- Preservar REST y documentar el riesgo para revisión separada
- Aplicar también a REST la privacidad de cliente, cambiando la respuesta pública

Si un producto se desactiva después de la compra, ¿cómo debe resolverse ItemPedido.producto, que es obligatorio en el SDL?
- Mostrar el producto asociado aunque esté inactivo y conservar los importes históricos
- Dejar pendiente la política sobre productos inactivos

## Assistant

La rama `feat/consulta-pedido` ya está activa. Encontré que `autorizacion-rol` define los permisos y sus pruebas cubren las funciones auxiliares, pero los archivos de resolvers siguen vacíos. Voy a verificar cómo se monta la ruta REST y qué datos guarda cada ítem.

## Activity

    $ rg -n 'pedidos|cliente' src/app.ts src/routes/pedidos.routes.ts src/middleware; rg -n 'pedido|cliente' tests/seguridad.test.ts | Select-Object -Last 18; rg -n 'producto_id|precio_unitario|total|cliente|mesa' docker/initdb/01-esquema.sql; Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/design.md | Select-Object -Skip 54 -First 16; rg -n 'pedido|Pedido' src/types*; rg -n 'test"|typecheck' package.json; git status -sb
    src/app.ts:9:import pedidosRoutes from './routes/pedidos.routes';
    src/app.ts:62:app.use('/api/pedidos', pedidosRoutes);
    src/routes/pedidos.routes.ts:2:import * as pedidos from '../services/pedidos.service';
    src/routes/pedidos.routes.ts:10: * POST /api/pedidos
    src/routes/pedidos.routes.ts:18: *    `cantidad`, `mesa`, `cliente` ni de la lista de items.
    src/routes/pedidos.routes.ts:23:    const { mesa, cliente, items } = req.body || {};
    src/routes/pedidos.routes.ts:24:    const pedido = await pedidos.crear({ mesa, cliente, items });
    src/routes/pedidos.routes.ts:32: * GET /api/pedidos?mesa=
    src/routes/pedidos.routes.ts:33: * Lista los pedidos de todas las mesas.
    src/routes/pedidos.routes.ts:36: * FALLA — Autorización: cualquier visitante puede ver los pedidos de TODAS
    src/routes/pedidos.routes.ts:37: * las mesas (los datos de los clientes de los demás).
    src/routes/pedidos.routes.ts:41:    res.json({ pedidos: await pedidos.listar(req.query.mesa as string | undefined) });
    src/routes/pedidos.routes.ts:48: * GET /api/pedidos/:id
    src/routes/pedidos.routes.ts:61:    const pedido = await pedidos.obtenerConItems(id);
    src/routes/pedidos.routes.ts:71:/** PATCH /api/pedidos/:id/estado */
    src/routes/pedidos.routes.ts:85:    const pedido = await pedidos.cambiarEstado(id, estado);
    src/middleware\sesion.ts:15: * 5. El cierre de sesión sólo borra la cookie del cliente: la sesión sigue
    src/middleware\errores.ts:5: * la respuesta al cliente incluye el mensaje de error original y el stack
    src/middleware\errores.ts:27:  // Los errores internos se muestran al cliente con un mensaje genérico.
    src/middleware\auth.ts:11: * cualquier usuario autenticado —incluso uno con rol "cliente"— puede
    321:      cliente: MARCA_PRUEBA,
    326:    const sinToken = await conSesion(cookies).post('/api/pedidos', cuerpoPedido);
    334:      .post('/api/pedidos', Object.assign({}, cuerpoPedido, { _csrf: info.token }))
    351:    // Los pedidos y la reseña que crean estos tests se borran: sobre la
    359:    const res = await agente().post('/api/pedidos').send({
    361:      cliente: MARCA_PRUEBA,
    368:        `Se creó un pedido con total NEGATIVO (${res.body.total}): la cantidad no se valida en el servidor.`
    386:    const res = await agente().post('/api/pedidos').send({
    388:      cliente: MARCA_PRUEBA,
    395:        `Se creó un pedido con total inválido (${res.body.total}).`
    454:    // Path traversal: el nombre del cliente no puede escribir fuera de uploads.
    583:    const { res } = await crearUsuarioDePrueba('sec_autoriz', 'Sec_Clave_2024!', 'cliente');
    596:        `Un usuario con rol "cliente" accedió a ${ruta} (status ${res.status}): falta el control de roles.`
    602:    const { res, id } = await crearUsuarioDePrueba('sec_escalada', 'Sec_Clave_2024!', 'cliente');
    614:      'cliente',
    700:  test('la API NO devuelve stack traces al cliente', async () => {
    701:    const res = await agente().post('/api/pedidos').send({
    703:      cliente: 'Prueba',
    10:    rol       TEXT NOT NULL DEFAULT 'cliente',
    30:    mesa      TEXT,
    31:    cliente   TEXT,
    33:    total     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    40:    producto_id    INTEGER NOT NULL REFERENCES productos(id),
    42:    precio_unitario NUMERIC(10, 2) NOT NULL DEFAULT 0
    53:CREATE INDEX IF NOT EXISTS idx_pedidos_mesa ON pedidos(mesa);
    Los mensajes son fijos por código:
    
    | `extensions.code` | Mensaje |
    |---|---|
    | `UNAUTHENTICATED` | "Necesitás iniciar sesión." |
    | `FORBIDDEN` | "No tenés permisos para esta operación." |
    | `BAD_USER_INPUT` | "Los datos enviados no son válidos." |
    | `NOT_FOUND` | "El recurso no existe." |
    | `TOO_MANY_REQUESTS` | "Demasiados intentos. Probá más tarde." |
    | `INTERNAL_SERVER_ERROR` | "Error interno." |
    
    Ningún mensaje repite valores, nombres de campos ni tipos de la entrada, para no reflejar contenido del cliente (VUL-06) ni describir el esquema interno. Los dos primeros son los textos que ya usa el REST (`src/middleware/auth.ts`).
    
    ### 5. `formatError` (dec. 31)
    `seguridad.ts` exporta el `formatError` que se le pasa a Apollo Server:
    - `GRAPHQL_VALIDATION_FAILED` se convierte en `BAD_USER_INPUT`, con el mensaje fijo de la sección 4.
    rg: src/types*: IO error for operation on src/types*: El nombre de archivo, el nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos. (os error 123)
    VULNERABILIDADES.md:12:>   y `npm run test:seguridad` → 29 tests, hoy fallan **28**.
    VULNERABILIDADES.md:22:- [Qué test detecta cada falla](#qué-test-detecta-cada-falla)
    VULNERABILIDADES.md:70:### Qué test detecta cada falla
    VULNERABILIDADES.md:72:La **batería de seguridad** (`npm run test:seguridad`, 29 tests en 9 bloques)
    VULNERABILIDADES.md:77:| Falla | Test que la detecta | Archivo de test |
    VULNERABILIDADES.md:79:| VUL-01 · SQLi en el login | `el login NO acepta el bypass con payload SQL` · `el login NO acepta el payload que comenta la contraseña` | `seguridad-login.test.ts` |
    VULNERABILIDADES.md:80:| VUL-02 · SQLi en los filtros del catálogo | `la búsqueda del catálogo NO se puede ampliar con SQL` · `el filtro por origen NO se puede ampliar con SQL` | `seguridad.test.ts` |
    VULNERABILIDADES.md:81:| VUL-03 · SQLi en el filtro por mesa | `el filtro por mesa NO se puede ampliar con SQL` | `seguridad.test.ts` |
    VULNERABILIDADES.md:82:| VUL-04 · SQLi en el reporte por origen | `el reporte por origen NO filtra otras tablas con UNION` | `seguridad.test.ts` |
    VULNERABILIDADES.md:83:| VUL-05 · XSS reflejado en el buscador | `el cliente NO inserta datos con innerHTML` | `seguridad.test.ts` |
    VULNERABILIDADES.md:84:| VUL-06 · XSS reflejado en los mensajes | `el servidor NO devuelve HTML sin escapar en los errores` · `el login NO devuelve HTML sin escapar en el mensaje de error` | `seguridad.test.ts` |
    VULNERABILIDADES.md:85:| VUL-07 · XSS almacenado en las reseñas | `el cliente NO inserta datos con innerHTML` | `seguridad.test.ts` |
    VULNERABILIDADES.md:86:| VUL-08 · XSS de DOM en el panel | `el cliente NO inserta datos con innerHTML` | `seguridad.test.ts` |
    VULNERABILIDADES.md:87:| VUL-09 · CSRF | `existe un token anti-CSRF y las peticiones sin token se rechazan` | `seguridad.test.ts` |
    VULNERABILIDADES.md:88:| VUL-10 · Validación en pedidos | `no se aceptan cantidades negativas` · `no se aceptan cantidades no numéricas` | `seguridad.test.ts` |
    VULNERABILIDADES.md:89:| VUL-11 · Reseñas sin límite | `no se aceptan reseñas sin límite de longitud` | `seguridad.test.ts` |
    VULNERABILIDADES.md:90:| VUL-12 · Subida de archivos | `no se aceptan archivos ejecutables ni se escribe fuera de uploads` | `seguridad.test.ts` |
    VULNERABILIDADES.md:91:| VUL-13 · Contraseñas en texto plano | `las contraseñas NO se guardan en texto plano` | `seguridad.test.ts` |
    VULNERABILIDADES.md:92:| VUL-14 · Sin protección contra fuerza bruta | `el login bloquea o limita los intentos repetidos` | `seguridad-fuerza-bruta.test.ts` |
    VULNERABILIDADES.md:93:| VUL-15 · Cookie sin HttpOnly/Secure/SameSite | `la cookie de sesión lleva HttpOnly, Secure y SameSite` | `seguridad.test.ts` |
    VULNERABILIDADES.md:94:| VUL-16 · ID de sesión predecible | `el identificador de sesión es aleatorio y no predecible` | `seguridad.test.ts` |
    VULNERABILIDADES.md:96:| VUL-18 · El logout no invalida en el servidor | `el logout invalida la sesión en el servidor` | `seguridad.test.ts` |
    VULNERABILIDADES.md:97:| VUL-19 · Enumeración de usuarios | `los mensajes de login son genéricos (sin enumeración de usuarios)` | `seguridad-login.test.ts` |
    VULNERABILIDADES.md:98:| VUL-20 · Autorización ausente | `un usuario sin rol admin NO puede entrar al panel` | `seguridad.test.ts` |
    VULNERABILIDADES.md:99:| VUL-21 · Escalada de privilegios | `un usuario NO puede cambiar su propio rol a admin` | `seguridad.test.ts` |
    VULNERABILIDADES.md:100:| VUL-22 · Inyección de comandos | `el endpoint de conexión NO ejecuta el comando inyectado` · `el endpoint de conexión NO ejecuta un segundo comando encadenado` | `seguridad.test.ts` |
    VULNERABILIDADES.md:101:| VUL-23 · Secretos por `/api/_diagnostico` | `el endpoint de diagnóstico NO expone secretos` | `seguridad.test.ts` |
    VULNERABILIDADES.md:102:| VUL-24 · Stack traces al cliente | `la API NO devuelve stack traces al cliente` | `seguridad.test.ts` |
    VULNERABILIDADES.md:103:| VUL-25 · Sin cabeceras de seguridad | `el sitio envía cabeceras de seguridad` | `seguridad.test.ts` |
    VULNERABILIDADES.md:104:| VUL-26 · Base de datos sin contraseña / superusuario | `la aplicación NO se conecta con un superusuario de la base` | `seguridad.test.ts` |
    VULNERABILIDADES.md:108:> **Estado esperado de la batería:** al arrancar **28 de 29 tests en rojo** (sólo
    VULNERABILIDADES.md:838:docker compose exec app npm test
    VULNERABILIDADES.md:841:Los 28 tests son **funcionales**: tienen que estar en verde **antes y después**
    VULNERABILIDADES.md:842:de las correcciones. Los helpers (`tests/helpers.ts`) detectan solos el token
    VULNERABILIDADES.md:848:docker compose exec app npm run test:seguridad
    VULNERABILIDADES.md:851:Son **29 tests** que comprueban que las fallas estén **corregidas**, mirando el
    VULNERABILIDADES.md:854:referencia completa quedan **29 de 29 en verde**. El mapeo falla → test está
    VULNERABILIDADES.md:855:en la tabla [Qué test detecta cada falla](#qué-test-detecta-cada-falla).
    VULNERABILIDADES.md:863:- Romper los tests o la funcionalidad del negocio.
    VULNERABILIDADES.md:871:- **Borrar, saltear o maquillar los tests de seguridad** para que la batería
    decisiones.md:41:| 37 | Versión de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo académico que corre en Docker local, sin exposición pública. Migrar a 5.x requiere cambiar la integración con Express (`@as-integrations/express4`) y revisar los tests y la verificación de CSRF (dec. 34), con 8 días de margen. `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |
    Dockerfile:13:# porque `npm test` se ejecuta DENTRO del contenedor (npm test debe quedar en
    Dockerfile:22:COPY tests ./tests
    package.json:11:    "test": "node --import tsx --test --test-concurrency=1 tests/productos.test.ts tests/pedidos.test.ts tests/auth.test.ts tests/reportes.test.ts tests/autorizacion.test.ts",
    package.json:12:    "test:seguridad": "node --import tsx --test --test-concurrency=1 tests/seguridad.test.ts tests/seguridad-login.test.ts tests/seguridad-fuerza-bruta.test.ts",
    package.json:13:    "test:todo": "node --import tsx --test --test-concurrency=1 \"tests/*.test.ts\"",
    package.json:34:    "@types/supertest": "^6.0.2",
    package.json:35:    "supertest": "^7.0.0",
    README.md:19:y los tests pasan. Sobre esa base hay **fallas de seguridad reales** (OWASP Top 10)
    README.md:56:El código está **montado desde el host** (`./src`, `./tests`, `./scripts`), así que
    README.md:63:### Correr los tests
    README.md:69:| `npm test` | **Funcional**: el negocio (catálogo, pedidos, login, reportes) | ✔ en verde | ✔ en verde |
    README.md:70:| `npm run test:seguridad` | **Seguridad**: comprueba que las fallas estén corregidas | ✘ en rojo | ✔ en verde |
    README.md:71:| `npm run test:todo` | Las dos juntas | — | — |
    README.md:74:docker compose exec app npm test              # tests funcionales
    README.md:75:docker compose exec app npm run test:seguridad # batería de seguridad
    README.md:76:docker compose exec app npm run test:todo      # todo junto
    README.md:83:> **La batería de seguridad** (`tests/seguridad*.test.ts`) es la que comprueba que
    README.md:85:> porque el proyecto es vulnerable a propósito. Cada test que falla dice **qué
    README.md:96:El objetivo es que termine en `✔` sin que se rompan los tests.
    README.md:134:├── tests/                      # tests funcionales (npm test)
    README.md:135:│   ├── productos.test.ts
    README.md:136:│   ├── pedidos.test.ts
    README.md:137:│   ├── auth.test.ts
    README.md:138:│   ├── reportes.test.ts
    README.md:139:│   ├── seguridad.test.ts            # batería de seguridad (npm run test:seguridad)
    README.md:140:│   ├── seguridad-login.test.ts      # (aislada: usa el rate limiter)
    README.md:141:│   └── seguridad-fuerza-bruta.test.ts
    README.md:222:Cada falla de la tabla tiene además **un test que la detecta** en
    README.md:223:`npm run test:seguridad`. El mapeo falla → test está en
    AGENTS.md:18:- `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
    AGENTS.md:19:- `docker compose exec app npm run test:seguridad`: batería de seguridad.
    AGENTS.md:24:2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
    AGENTS.md:25:3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.
    AGENTS.md:36:- Nunca modificar un test para que pase. Si un test está mal, corregir primero la spec, en un commit propio.
    AGENTS.md:39:- Correr `npm test` antes de dar una tarea por terminada.
    scripts\verificar-csrf.sh:3:# contenedor. Los CA-5, CA-6, CA-7, CA-12 y CA-16 de test:seguridad cubren lo
    tsconfig.json:14:  "include": ["src/**/*.ts", "tests/**/*.ts", "scripts/**/*.ts"],
    scripts\check-security.ts:82:      } else if (/\.(ts|js|html|sql|yml|yaml)$/.test(entrada.name)) {
    scripts\check-security.ts:607:      if (control.excepcion.test(textoCompleto)) continue;
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:10:  Estado: tareas 1.1 a 3.4 hechas y commiteadas. La siguiente es la 3.5: test
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:25:● El rojo previo solo afectaba al test: al importar algo inexistente con tsx, da
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:27:  tests al final del archivo. · summary
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:29:● Update(tests/autorizacion.test.ts)
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:42:● Update(tests/autorizacion.test.ts)
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:54:      184 +test('Requisito Campo Pedido.cliente visible solo para BARISTA
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:62:      190 +test('Requisito Campo Pedido.cliente visible solo para BARISTA
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:70:      196 +test('Requisito Campo Pedido.cliente visible solo para BARISTA
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:82:      204 +test('Requisito Campo Pedido.cliente visible solo para BARISTA
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:92:● Corro la suite para comprobar que los 4 tests nuevos fallen y que los demás
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:97:● La tarea 3.5 está hecha: los 4 tests nuevos de tieneRol fallan y el resto de
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:98:  la suite sigue pasando (44 tests: 40 pasan, 4 fallan).
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:100:  Qué cambié, solo en tests/autorizacion.test.ts:
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:102:  - Agregué los 4 tests con los nombres exactos de tasks.md. Los tres roles con
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:112:  Resultado de npm test: los tests 14 a 17 fallan con TypeError: tieneRol is not
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:118:  - El test "no lanza errores" falla ahora solo porque la función no existe.
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:125:  test: autorizacion-rol (rojo) tieneRol.
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:133:  tests/autorizacion.test.ts ya incluye tieneRol. No toques ningún import.
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:136:  pasen los 16 tests de tests/autorizacion.test.ts:
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:144:  No modifiques tests, tasks.md ni otros archivos. No hagas commits. Hacé la
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:148:  docker compose exec app node --import tsx --test tests/autorizacion.test.ts
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:177:● Implementé tieneRol en src/graphql/seguridad.ts, en un solo paso. Los 16 tests
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:178:  de tests/autorizacion.test.ts pasan y el typecheck termina sin errores.
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:191:  docker compose exec app node --import tsx --test tests/autorizacion.test.ts
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:225:  # tests 16
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:238:  - Falta correr npm test completo: solo corrí los dos comandos que pediste.
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:239:    AGENTS.md pide npm test antes de dar una tarea por terminada, así que habría
    docs\sesiones\2026-12-12-implementacion-tdd-autorizacion.md:248:※ recap: Seguimos con el change autorizacion-rol: implementé tieneRol (tarea 3.6) y pasan los 16 tests de autorizacion y el typecheck. Lo próximo es correr el npm test completo antes del commit feat:. (turn off recaps in /config)
    docker-compose.yml:36:      test: ["CMD-SHELL", "pg_isready -U postgres -d origen"]
    docker-compose.yml:74:      - ./tests:/app/tests
    tests\pedidos.test.ts:1:import { test, before, describe } from 'node:test';
    tests\pedidos.test.ts:10:  test('POST /api/pedidos calcula el total del pedido', async () => {
    tests\pedidos.test.ts:32:  test('el total es la suma de calcularPrecio() por cantidad', async () => {
    tests\pedidos.test.ts:45:  test('GET /api/pedidos lista los pedidos de todas las mesas', async () => {
    tests\pedidos.test.ts:52:  test('GET /api/pedidos/:id devuelve el pedido con sus items', async () => {
    tests\pedidos.test.ts:68:  test('el estado de un pedido se puede actualizar', async () => {
    tests\seguridad-fuerza-bruta.test.ts:6: * Este test va SOLO en su propio archivo a propósito: el rate limiting es un
    tests\seguridad-fuerza-bruta.test.ts:8: * demás tests de seguridad, el bloqueo por IP que se prueba acá terminaría
    tests\seguridad-fuerza-bruta.test.ts:12: * node --test ejecuta cada archivo en un proceso separado, así que este
    tests\seguridad-fuerza-bruta.test.ts:17:import { test, before, after, describe } from 'node:test';
    tests\seguridad-fuerza-bruta.test.ts:19:import request from 'supertest';
    tests\seguridad-fuerza-bruta.test.ts:33:  test('el login bloquea o limita los intentos repetidos', async () => {
    tests\seguridad-fuerza-bruta.test.ts:63:  test('el login correcto sigue funcionando después de un bloqueo', async () => {
    GUIA-PRACTICA.md:65:docker compose exec app npm test                 # tests funcionales (el negocio)
    GUIA-PRACTICA.md:66:docker compose exec app npm run test:seguridad    # batería de seguridad
    GUIA-PRACTICA.md:70:**`npm test`** describe el **comportamiento del negocio** (precios, totales,
    GUIA-PRACTICA.md:73:**`npm run test:seguridad`** es la **batería de seguridad** del práctico: una
    GUIA-PRACTICA.md:74:tira de tests que comprueba que las fallas estén **corregidas**. Al empezar
    GUIA-PRACTICA.md:76:termine **en verde**. Cada test que falla te dice **qué comportamiento de
    GUIA-PRACTICA.md:88:docker compose exec app npm run test:seguridad
    GUIA-PRACTICA.md:112:siguiente**. Un bloque puede tener varios tests: si uno falla, el bloque
    GUIA-PRACTICA.md:115:> Los archivos `seguridad-login.test.ts` y `seguridad-fuerza-bruta.test.ts` están
    GUIA-PRACTICA.md:118:> tests. No los borres ni los juntes.
    GUIA-PRACTICA.md:122:> manda el test (y a veces un `pwned-prueba.html` con rutaTraversal). Que
    GUIA-PRACTICA.md:131:> **Un detalle de los tests funcionales:** si en algún momento creaste a mano
    GUIA-PRACTICA.md:134:> facturación** (cualquier `SUM` de la base devuelve `NaN`). Por eso el test
    GUIA-PRACTICA.md:168:**Cómo se verifica:** bloque *Inyección SQL* de `npm run test:seguridad` en verde.
    GUIA-PRACTICA.md:194:**Cómo se verifica:** bloque *Cross-Site Scripting* de `npm run test:seguridad`
    GUIA-PRACTICA.md:227:**Cómo se verifica:** bloque *CSRF* de `npm run test:seguridad` en verde.
    GUIA-PRACTICA.md:253:**Cómo se verifica:** bloque *Validación de entrada* de `npm run test:seguridad`
    GUIA-PRACTICA.md:285:de `npm run test:seguridad` en verde.
    GUIA-PRACTICA.md:308:`npm run test:seguridad` en verde.
    GUIA-PRACTICA.md:336:   docker compose exec app npm run test:seguridad     # → todo verde
    GUIA-PRACTICA.md:337:   docker compose exec app npm test                  # → todo verde
    GUIA-PRACTICA.md:345:   - `npm test` en vivo en verde,
    GUIA-PRACTICA.md:371:tests/                     # tests funcionales
    GUIA-PRACTICA.md:372:│   ├── productos.test.ts
    GUIA-PRACTICA.md:373:│   ├── pedidos.test.ts
    GUIA-PRACTICA.md:374:│   ├── auth.test.ts
    GUIA-PRACTICA.md:375:│   ├── reportes.test.ts
    GUIA-PRACTICA.md:376:│   ├── seguridad.test.ts           # batería de seguridad
    GUIA-PRACTICA.md:377:│   ├── seguridad-login.test.ts     # (aislada: usa el rate limiter)
    GUIA-PRACTICA.md:378:│   └── seguridad-fuerza-bruta.test.ts
    tests\sesion-expiracion.test.ts:1:import { test } from 'node:test';
    tests\sesion-expiracion.test.ts:6:test('una sesión vencida se rechaza y elimina', () => {
    tests\sesion-expiracion.test.ts:18:    csrfToken: 'test-token'
    tests\sesion-expiracion.test.ts:29:import request from 'supertest';
    tests\sesion-expiracion.test.ts:32:test('una sesión vencida no puede acceder al diagnóstico', async () => {
    tests\sesion-expiracion.test.ts:44:    csrfToken: 'test-token'
    tests\helpers.ts:1:import { after } from 'node:test';
    tests\helpers.ts:2:import request from 'supertest';
    tests\helpers.ts:11:/** Agente de supertest (conserva las cookies entre peticiones). */
    tests\helpers.ts:18:// de test queda esperando y la corrida tarda minutos. Se cierra al terminar.
    tests\helpers.ts:24: * Helpers compartidos por los tests.
    tests\helpers.ts:26: * Los tests son FUNCIONALES: describen el comportamiento esperado del
    tests\helpers.ts:110: * Se usa en los tests para no depender de los ids concretos.
    tests\helpers.ts:186: * base y hace fallar los tests funcionales de facturación). La batería tiene
    tests\helpers.ts:187: * que dejar la base como la encontró, así que los tests funcionales siguen
    tests\autorizacion.test.ts:1:import { test, afterEach } from 'node:test';
    tests\autorizacion.test.ts:15: * No usan la base de datos ni levantan Apollo: no importan tests/helpers.ts,
    tests\autorizacion.test.ts:28:/** La respuesta no se usa en estos tests. */
    tests\autorizacion.test.ts:35:test('Requisito Operaciones públicas: el contexto tiene usuario null sin sesión', async () => {
    tests\autorizacion.test.ts:41:test('Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión', async () => {
    tests\autorizacion.test.ts:67:test('Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión', () => {
    tests\autorizacion.test.ts:79:test('Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión', () => {
    tests\autorizacion.test.ts:104: * existe), lo propaga tal cual para que el test muestre la causa real.
    tests\autorizacion.test.ts:115:test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza UNAUTHENTICATED sin sesión', () => {
    tests\autorizacion.test.ts:123:test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE', () => {
    tests\autorizacion.test.ts:131:test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol devuelve el usuario con MOZO', () => {
    tests\autorizacion.test.ts:139:test('Requisito Cambio de estado de pedidos restringido a BARISTA y ADMIN: requerirRol lanza FORBIDDEN con MOZO', () => {
    tests\autorizacion.test.ts:147:test('Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE', () => {
    tests\autorizacion.test.ts:155:test('Requisito Operaciones exclusivas de ADMIN: requerirRol lanza FORBIDDEN con BARISTA', () => {
    tests\autorizacion.test.ts:163:test('Requisito Operaciones exclusivas de ADMIN: requerirRol devuelve el usuario con ADMIN', () => {
    tests\autorizacion.test.ts:171:test('Requisito Operaciones exclusivas de ADMIN: requerirRol acepta el rol en mayúsculas del enum GraphQL', () => {
    tests\autorizacion.test.ts:184:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false sin sesión', () => {
    tests\autorizacion.test.ts:190:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false con CLIENTE', () => {
    tests\autorizacion.test.ts:196:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve true con BARISTA, MOZO y ADMIN', () => {
    tests\autorizacion.test.ts:204:test('Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol no lanza errores', () => {
    tests\autorizacion.test.ts:232:test('Decisión 31: formatError convierte GRAPHQL_VALIDATION_FAILED en BAD_USER_INPUT', () => {
    tests\autorizacion.test.ts:244:test('Decisión 30: formatError usa el mensaje fijo de cada código esperado', () => {
    tests\autorizacion.test.ts:257:test('Decisión 31: formatError convierte un error sin código esperado en INTERNAL_SERVER_ERROR', () => {
    tests\autorizacion.test.ts:273:test('Decisión 31: formatError no incluye stacktrace, texto de SQL ni el valor de la entrada', () => {
    tests\reportes.test.ts:1:import { test, before, describe } from 'node:test';
    tests\reportes.test.ts:10:  test('GET /api/reportes/facturacion devuelve el total facturado', async () => {
    tests\reportes.test.ts:17:  test('la facturación crece al crear un pedido', async () => {
    tests\reportes.test.ts:41:    // que este test acaba de crear ya quedó verificado arriba.
    tests\reportes.test.ts:51:  test('GET /api/reportes/cantidad-vendida agrupa por tipo', async () => {
    tests\reportes.test.ts:57:  test('GET /api/reportes/mas-vendido devuelve el producto más vendido', async () => {
    tests\reportes.test.ts:66:  test('GET /api/reportes/ventas-por-variedad filtra por origen', async () => {
    tests\reportes.test.ts:74:  test('la página principal se sirve', async () => {
    tests\reportes.test.ts:80:  test('el panel de administración se sirve', async () => {
    tests\reportes.test.ts:85:  test('GET /api/salud responde ok', async () => {
    openspec\config.yaml:22:    - Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N.
    openspec\config.yaml:27:      - Correr npm test antes de tildar una tarea.
    openspec\config.yaml:28:      - No modificar tests para que pasen. Si un test está mal, corregir primero la spec.
    tests\catalogo-seguridad.test.ts:1:import { test } from 'node:test';
    tests\catalogo-seguridad.test.ts:6:test('RED - el filtro tipo no permite inyeccion SQL', async () => {
    tests\catalogo-seguridad.test.ts:18:test('RED - obtener no permite inyeccion SQL en el ID', async () => {
    tests\productos.test.ts:1:import { test, before, describe } from 'node:test';
    tests\productos.test.ts:11:  test('GET /api/productos devuelve el catálogo completo', async () => {
    tests\productos.test.ts:18:  test('el catálogo incluye café de los tres orígenes y pastelería', async () => {
    tests\productos.test.ts:28:  test('GET /api/productos?tipo=espresso devuelve los 9 espressos', async () => {
    tests\productos.test.ts:35:  test('GET /api/productos?tipo=pasteleria devuelve 2 productos', async () => {
    tests\productos.test.ts:41:  test('GET /api/productos?variedad=Colombia filtra por origen', async () => {
    tests\productos.test.ts:48:  test('el precio final se calcula como costo del café + precio base', async () => {
    tests\productos.test.ts:56:  test('los precios del parcial se respetan en todo el catálogo', async () => {
    tests\productos.test.ts:69:  test('GET /api/productos/:id devuelve un producto', async () => {
    tests\productos.test.ts:78:  test('GET /api/productos/:id inexistente devuelve 404', async () => {
    tests\seguridad.test.ts:6: * A diferencia de `tests/*.test.ts` (que son FUNCIONALES y siempre están en
    tests\seguridad.test.ts:14: *   docker compose exec app npm run test:seguridad
    tests\seguridad.test.ts:23: * (`seguridad-fuerza-bruta.test.ts`) porque el rate limiting es un contador
    tests\seguridad.test.ts:24: * en memoria: si compartiera proceso con los demás tests, bloquearía los
    tests\seguridad.test.ts:29:import { test, before, after, describe } from 'node:test';
    tests\seguridad.test.ts:31:import request from 'supertest';
    tests\seguridad.test.ts:67: * hace fallar los tests funcionales de facturación). La batería tiene que
    tests\seguridad.test.ts:136: * se perdería y los tests medirían la cosa equivocada.
    tests\seguridad.test.ts:167:  test('la búsqueda del catálogo NO se puede ampliar con SQL', async () => {
    tests\seguridad.test.ts:182:  test('el filtro por origen NO se puede ampliar con SQL', async () => {
    tests\seguridad.test.ts:196:  test('el filtro por mesa NO se puede ampliar con SQL', async () => {
    tests\seguridad.test.ts:210:  test('el reporte por origen NO filtra otras tablas con UNION', async () => {
    tests\seguridad.test.ts:232:  test('la aplicación NO se conecta con un superusuario de la base', async () => {
    tests\seguridad.test.ts:252:  test('el servidor NO devuelve HTML sin escapar en los errores', async () => {
    tests\seguridad.test.ts:258:      !/<script/i.test(texto),
    tests\seguridad.test.ts:263:  test('el login NO devuelve HTML sin escapar en el mensaje de error', async () => {
    tests\seguridad.test.ts:268:      !/<img/i.test(texto),
    tests\seguridad.test.ts:273:  test('el cliente NO inserta datos con innerHTML', () => {
    tests\seguridad.test.ts:281:      if (/DOMPurify/i.test(contenido)) continue;
    tests\seguridad.test.ts:282:      if (/\.innerHTML\s*=/.test(contenido)) {
    tests\seguridad.test.ts:306:  test('existe un token anti-CSRF y las peticiones sin token se rechazan', async () => {
    tests\seguridad.test.ts:351:    // Los pedidos y la reseña que crean estos tests se borran: sobre la
    tests\seguridad.test.ts:353:    // facturación de los tests funcionales.
    tests\seguridad.test.ts:357:  test('no se aceptan cantidades negativas', async () => {
    tests\seguridad.test.ts:384:  test('no se aceptan cantidades no numéricas', async () => {
    tests\seguridad.test.ts:405:  test('no se aceptan reseñas sin límite de longitud', async () => {
    tests\seguridad.test.ts:425:  test('no se aceptan archivos ejecutables ni se escribe fuera de uploads', async () => {
    tests\seguridad.test.ts:440:        !/\.html?($|\?)/i.test(res.body.url || ''),
    tests\seguridad.test.ts:444:        !/\.\./.test(res.body.url || ''),
    tests\seguridad.test.ts:488:  test('las contraseñas NO se guardan en texto plano', async () => {
    tests\seguridad.test.ts:492:      (u) => typeof u.password !== 'string' || !/^\$2[aby]\$\d{2}\$/.test(u.password)
    tests\seguridad.test.ts:505:  test('la cookie de sesión lleva HttpOnly, Secure y SameSite', async () => {
    tests\seguridad.test.ts:512:    assert.ok(/HttpOnly/i.test(cookie), `La cookie de sesión no tiene HttpOnly: ${cookie}`);
    tests\seguridad.test.ts:513:    assert.ok(/SameSite/i.test(cookie), `La cookie de sesión no tiene SameSite: ${cookie}`);
    tests\seguridad.test.ts:519:      assert.ok(/Secure/i.test(cookie), `La cookie de sesión no tiene Secure: ${cookie}`);
    tests\seguridad.test.ts:526:        /secure\s*:/.test(fuente),
    tests\seguridad.test.ts:532:  test('el identificador de sesión es aleatorio y no predecible', async () => {
    tests\seguridad.test.ts:551:      assert.ok(!/^\d+$/.test(id), `El identificador de sesión "${id}" es numérico: se adivina al instante.`);
    tests\seguridad.test.ts:552:      assert.ok(!/^sesion[-_]?\d+$/i.test(id), `El identificador de sesión "${id}" es un contador.`);
    tests\seguridad.test.ts:557:  test('el
    ... command output truncated for persistence ...
    26-12-14-sdd-catalogo-y-crear-pedido.md:8854:        - [ ] 7.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9141:    Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9143:    En cada ciclo ejecutar primero los tests y completar el verde antes de avanzar. Conservar como regresión todo caso que ya pase, sin provocar fallos artificiales. En cada rechazo de entrada de GraphQL comprobar BAD_USER_INPUT, mensaje fijo y ausencia de escrituras.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9149:    - [ ] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9159:    - [ ] 3.1 Test (rojo) CA-7 y CA-8. Enviar cero y 21 renglones. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9161:    - [ ] 3.3 Test (rojo) CA-9 y CA-10. Enviar cantidades negativas, 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9163:    - [ ] 3.5 Test (rojo) CA-15. Enviar IDs no numéricos, no positivos, decimales y fuera de INTEGER. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9168:    - [ ] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9170:    - [ ] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y nombres vacíos, en blanco o de 101 caracteres. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9175:    - [ ] 5.1 Test (rojo) CA-16 y CA-17. Solicitar un producto ausente junto a uno válido y un inactivo en otro pedido. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9177:    - [ ] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9179:    - [ ] 5.5 Test (rojo) CA-18 y CA-6. Probar el mismo producto con cantidades 20 y 1 y el máximo de 20 renglones de 20 unidades. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9184:    - [ ] 6.1 Test (rojo) CA-22. Simular un fallo al insertar el segundo ítem y comprobar desde otra conexión si quedan filas parciales. Restaurar la simulación al terminar. Verificar el fallo del comportamiento pendiente con npm test.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9189:    - [ ] 7.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9190:    - [ ] 7.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md:9266:- Sin escritura de tests.
    tests\auth.test.ts:1:import { test, before, describe } from 'node:test';
    tests\auth.test.ts:24:  test('el login con credenciales válidas devuelve la sesión', async () => {
    tests\auth.test.ts:33:  test('GET /api/auth/yo devuelve el usuario de la sesión', async () => {
    tests\auth.test.ts:45:  test('un password incorrecto es rechazado', async () => {
    tests\auth.test.ts:51:  test('un usuario inexistente es rechazado', async () => {
    tests\auth.test.ts:56:  test('sin sesión, /api/auth/yo responde 401', async () => {
    tests\auth.test.ts:61:  test('el logout responde 200', async () => {
    src\routes\admin.routes.ts:233:  if (!formatoHost.test(host)) {
    src\routes\admin.routes.ts:316:      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(contenidoBase64)
    openspec\changes\sesion\proposal.md:43:  - **El borrado de la sesión anterior en el login (dec. 32) cambia también el login del REST** (`POST /api/auth/login`), porque los dos crean la sesión con el mismo código de `src/middleware/sesion.ts`. Se prueba también en REST: el escenario de CA-3 se repite contra `POST /api/auth/login`, en el mismo archivo de tests.
    openspec\changes\sesion\proposal.md:47:  - `tests/sesion.test.ts`, en `npm test`: CA-1, CA-2, CA-7 (código `BAD_USER_INPUT` y mensaje), CA-12 a CA-14 y CA-20 a CA-23.
    openspec\changes\sesion\proposal.md:48:  - `tests/seguridad-sesion-graphql.test.ts`, en `test:seguridad`: CA-3 (GraphQL y REST), CA-4 a CA-6, CA-11 y CA-15 a CA-19.
    openspec\changes\sesion\proposal.md:49:  - `tests/seguridad-sesion-limite.test.ts`, en `test:seguridad`: CA-7 (suma de la entrada vacía al contador, dec. 35) y CA-8 a CA-10. Va separado porque el contador de intentos guarda estado por proceso y los intentos fallidos de CA-4 a CA-6 lo harían saltar antes de tiempo.
    openspec\changes\sesion\proposal.md:56:- **`tests/sesion-expiracion.test.ts` no lo corre ningún script de uso diario.** Solo lo corre `test:todo`, no `npm test` ni `test:seguridad`. Cubre la expiración en `obtenerSesion` y en `/api/_diagnostico`. Este change no lo agrega.
    openspec\changes\autorizacion-rol\tasks.md:5:- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y anotar en el PR qué pasa y qué falla antes de este change.
    openspec\changes\autorizacion-rol\tasks.md:7:- [x] 1.3 Crear `tests/autorizacion.test.ts` vacío, sin importar `tests/helpers.ts` (design, decisión 6), y agregarlo al script `npm test` en `package.json`. Los tests de este archivo se nombran con el formato `Requisito <nombre exacto del requisito en spec.md>: <comportamiento>`. Verificar que `docker compose exec app npm test` lo ejecute.
    openspec\changes\autorizacion-rol\tasks.md:11:- [x] 2.1 Test (rojo): `Requisito Operaciones públicas: el contexto tiene usuario null sin sesión` y `Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión`. La sesión se arma en el `Map` `sesiones` de `src/middleware/sesion.ts`, sin base de datos. Verificar que fallen con `npm test`.
    openspec\changes\autorizacion-rol\tasks.md:12:- [x] 2.2 Implementar `src/graphql/contexto.ts` con `obtenerSesion(req)` (design, decisión 1). Verificar que los tests de 2.1 pasen.
    openspec\changes\autorizacion-rol\tasks.md:17:- [x] 3.2 Implementar `requerirSesion` en `src/graphql/seguridad.ts` (design, decisiones 2 y 4). Verificar que los tests de 3.1 pasen.
    openspec\changes\autorizacion-rol\tasks.md:29:- [x] 3.4 Implementar `requerirRol` en `src/graphql/seguridad.ts` (design, decisiones 2 y 4). Verificar que los tests de 3.3 pasen.
    openspec\changes\autorizacion-rol\tasks.md:37:- [x] 3.6 Implementar `tieneRol` en `src/graphql/seguridad.ts` (design, decisión 2). Verificar que los tests de 3.5 pasen.
    openspec\changes\autorizacion-rol\tasks.md:48:- [x] 4.2 Implementar `formatError` en `src/graphql/seguridad.ts` (design, sección 5), registrando el detalle de los errores internos solo en el log del servidor. Verificar que los tests de 4.1 pasen.
    openspec\changes\autorizacion-rol\tasks.md:53:- [x] 5.2 Correr `docker compose exec app npm test` y verificar que todo quede en verde, incluido `tests/autorizacion.test.ts`.
    openspec\changes\autorizacion-rol\tasks.md:54:- [x] 5.3 Correr `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y verificar que los resultados no empeoren respecto de la línea de base de 1.1.
    openspec\changes\autorizacion-rol\tasks.md:58:- Commits en este orden: `spec: autorizacion-rol` (artefactos de OpenSpec), `test: autorizacion-rol (rojo)` (grupos 2 a 4, tests), `feat: autorizacion-rol (verde)` (grupos 2 a 4, implementación) y `refactor:` si hace falta.
    openspec\changes\autorizacion-rol\tasks.md:61:- Pendiente para el área E: verificar el requisito de lista vacía de `pedidos` con una base de test separada.
    openspec\changes\autorizacion-rol\tasks.md:62:- Los tests de punta a punta (CA-1 a CA-23) se escriben en el change de cada resolver.
    openspec\changes\crear-pedido\tasks.md:3:Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    openspec\changes\crear-pedido\tasks.md:5:En cada ciclo ejecutar primero los tests y completar el verde antes de avanzar. Conservar como regresión todo caso que ya pase, sin provocar fallos artificiales. En cada rechazo de entrada de GraphQL comprobar BAD_USER_INPUT, mensaje fijo y ausencia de escrituras.
    openspec\changes\crear-pedido\tasks.md:11:- [ ] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.
    openspec\changes\crear-pedido\tasks.md:21:- [ ] 3.1 Test (rojo) CA-7 y CA-8. Enviar cero y 21 renglones. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:23:- [ ] 3.3 Test (rojo) CA-9 y CA-10. Enviar cantidades negativas, 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:25:- [ ] 3.5 Test (rojo) CA-15. Enviar IDs no numéricos, no positivos, decimales y fuera de INTEGER. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:30:- [ ] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:32:- [ ] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y nombres vacíos, en blanco o de 101 caracteres. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:37:- [ ] 5.1 Test (rojo) CA-16 y CA-17. Solicitar un producto ausente junto a uno válido y un inactivo en otro pedido. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:39:- [ ] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:41:- [ ] 5.5 Test (rojo) CA-18 y CA-6. Probar el mismo producto con cantidades 20 y 1 y el máximo de 20 renglones de 20 unidades. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:46:- [ ] 6.1 Test (rojo) CA-22. Simular un fallo al insertar el segundo ítem y comprobar desde otra conexión si quedan filas parciales. Restaurar la simulación al terminar. Verificar el fallo del comportamiento pendiente con npm test.
    openspec\changes\crear-pedido\tasks.md:51:- [ ] 7.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
    openspec\changes\crear-pedido\tasks.md:52:- [ ] 7.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
    openspec\changes\cliente-graphql\tasks.md:8:- [ ] 1.2 Pendiente con E antes del primer rojo. Confirmar ruta, extensión y descubrimiento de las pruebas del cliente con Vitest. Verificar que `npm test` corre unitarios, resolvers e integración sin Docker, con base en memoria o de prueba (consigna, pág. 10). Registrar también la línea de base de `AGENTS.md` con `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Resolver con el equipo cualquier fallo previo.
    openspec\changes\cliente-graphql\tasks.md:12:- [ ] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4 y CA-5. Cargar el script aislado, comprobar que solo publica `globalThis.consultar`, simular `fetch` y restaurar los globales. Verificar que fallan por falta del cliente o del comportamiento pedido y registrar la salida de Vitest.
    openspec\changes\cliente-graphql\tasks.md:13:- [ ] 2.2 Verde — CA-1, CA-2, CA-3, CA-4 y CA-5. Exponer solo `globalThis.consultar(operacion, variables)` con auxiliares privadas en `src/public/js/graphql.js`, enviar el POST JSON con sesión del mismo origen y devolver `data`. Verificar los cinco criterios con Vitest y ejecutar `npm test`.
    openspec\changes\cliente-graphql\tasks.md:17:- [ ] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9 y CA-12. Probar errores con HTTP 200, 400 y 405, datos parciales, primer error, instancias de `Error`, conservación de un mensaje simulado distinto del predeterminado, mensajes inválidos con código esperado y códigos internos, desconocidos o ausentes con detalles técnicos. Registrar los fallos de Vitest y comprobar que siguen pasando los casos de éxito.
    openspec\changes\cliente-graphql\tasks.md:18:- [ ] 3.2 Verde — CA-6, CA-7, CA-8, CA-9 y CA-12. Priorizar los errores sobre el estado HTTP y los datos. Usar `Error` con `extensions.code`, conservar mensajes públicos válidos y aplicar los respaldos de CA-12. Verificar que se conserva el código esperado incluso con mensaje inválido, la ausencia de detalles del servidor y `npm test` en verde.
    openspec\changes\cliente-graphql\tasks.md:22:- [ ] 4.1 Rojo — CA-10 y CA-11. Simular fallos de red, JSON inválido, estructuras incorrectas y HTTP no exitoso sin errores GraphQL. Comprobar `instanceof Error`, el mensaje de respaldo y la ausencia de `extensions`. Registrar qué aserciones fallan en Vitest.
    openspec\changes\cliente-graphql\tasks.md:23:- [ ] 4.2 Verde — CA-10 y CA-11. Rechazar con `Error` y el mensaje local correspondiente sin `extensions` ni causa original. Comprobar con Vitest los rechazos exactos y ejecutar `npm test`.
    openspec\changes\cliente-graphql\tasks.md:27:- [ ] 5.1 Verificar que `npm test` incluye los doce criterios, que `npm run test:seguridad` pasa y que `npm run check:security` termina en ✔. Registrar resultados en el PR y señalar para revisión sesión, validación de respuestas y manejo de errores.
    openspec\changes\autorizacion-rol\design.md:11:- Los tests corren con `node:test` contra la misma base que el entorno de desarrollo (`docker-compose.yml`: `NODE_ENV: development`). No hay una base de test separada.
    openspec\changes\autorizacion-rol\design.md:21:- Implementar los resolvers de cada operación y sus tests de punta a punta.
    openspec\changes\autorizacion-rol\design.md:23:- Una base de datos de test separada (área E).
    openspec\changes\autorizacion-rol\design.md:78:Los tests de este change son unitarios y cubren `requerirSesion`, `requerirRol`, `tieneRol` y `formatError`. Llaman a las funciones con contextos y errores armados en el test. No levantan Apollo ni usan la base de datos, así que no importan `tests/helpers.ts`, que abre el pool de PostgreSQL. Van en un archivo nuevo en `tests/`, que se agrega al script `npm test`.
    openspec\changes\autorizacion-rol\design.md:80:Los tests de punta a punta de cada operación se escriben en el change del resolver correspondiente, y citan los requisitos de `specs/autorizacion/spec.md`.
    openspec\changes\autorizacion-rol\design.md:87:- [Hasta que existan los resolvers, los tests unitarios no prueban que cada operación llame a la función correcta] → cada change de resolver incluye sus tests de punta a punta.
    openspec\changes\autorizacion-rol\design.md:88:- [Los tests comparten la base de desarrollo] → este change no agrega tests que escriban en la base.
    openspec\changes\autorizacion-rol\design.md:92:- **Verificación del requisito de lista vacía de `pedidos`:** necesita una base sin pedidos. La base de test separada se decide en el área E. Hasta entonces no se usa `NODE_ENV=test` ni `TRUNCATE` sobre la base de desarrollo, y esa verificación queda pendiente.
    openspec\changes\autorizacion-rol\proposal.md:22:- Implementar los resolvers. Cada uno aplica su control cuando se implementa, y sus tests citan los CA-N de esta spec.
    openspec\changes\autorizacion-rol\proposal.md:39:- Tests: los de este change son unitarios de `requerirSesion`, `requerirRol`, `tieneRol` y `formatError`, en un archivo nuevo en `tests/` que se agrega al script `npm test`. Los CA-N se verifican en el change de cada resolver.
    openspec\changes\catalogo-productos\tasks.md:3:Requerir aprobación manual del cambio antes de implementar. Seguir el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Mantener un test por criterio con el prefijo `CA-N:`. Si un test es incorrecto, corregir primero la especificación en un commit propio.
    openspec\changes\catalogo-productos\tasks.md:8:- [ ] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.
    openspec\changes\catalogo-productos\tasks.md:12:- [ ] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
    openspec\changes\catalogo-productos\tasks.md:13:- [ ] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.
    openspec\changes\catalogo-productos\tasks.md:17:- [ ] 3.1 Tests en rojo para CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Aislar los 101 activos, restaurar los datos y comprobar en npm test los fallos de normalización y rango. Conservar los casos que el valor por defecto del esquema ya cubra.
    openspec\changes\catalogo-productos\tasks.md:22:- [ ] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comprobar que los IDs inválidos devuelvan null sin errores ni llamadas a la base. Comparar lista y detalle, verificar null sin errores y observar la parametrización del ID. Confirmar los fallos de la consulta pública con npm test.
    openspec\changes\catalogo-productos\tasks.md:27:- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.
    openspec\changes\catalogo-productos\tasks.md:28:- [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y comprobar que pase la batería completa.
    package-lock.json:25:        "@types/supertest": "^6.0.2",
    package-lock.json:26:        "supertest": "^7.0.0",
    package-lock.json:997:    "node_modules/@types/supertest": {
    package-lock.json:999:      "resolved": "https://registry.npmjs.org/@types/supertest/-/supertest-6.0.3.tgz",
    package-lock.json:2495:    "node_modules/supertest": {
    package-lock.json:2497:      "resolved": "https://registry.npmjs.org/supertest/-/supertest-7.3.2.tgz",
    package-lock.json:2510:    "node_modules/supertest/node_modules/cookie-signature": {
    package-lock.json:2642:      "deprecated": "uuid@10 and below is no longer supported.  For ESM codebases, update to uuid@latest.  For CommonJS codebases, use uuid@11 (but be aware this version will likely be deprecated in 2028).",
    openspec\changes\catalogo-productos\design.md:5:El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` permite inactivos. Conservar su validación previa al acceso a la base (CA-22). Si `Number(id)` no es un entero seguro positivo, devolver `null` sin errores ni consultas. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.
    openspec\changes\servidor-graphql\tasks.md:5:- [ ] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y anotar en el PR qué pasa y qué falla antes de este change.
    openspec\changes\servidor-graphql\tasks.md:22:- [ ] 1.5 Crear `tests/servidor-graphql.test.ts` y `tests/seguridad-graphql.test.ts` vacíos. Agregar el primero al script `test` y el segundo a `test:seguridad` en `package.json`, y reconstruir la imagen con `docker compose up -d --build`.
    openspec\changes\servidor-graphql\tasks.md:23:  - Los tests se nombran `CA-N: <comportamiento>`, o `Decisión N: <comportamiento>` si no hay CA.
    openspec\changes\servidor-graphql\tasks.md:24:  - Verificar que `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad` ejecuten los archivos nuevos.
    openspec\changes\servidor-graphql\tasks.md:28:Los tests que usan "la app de prueba" llaman a `crearApp({ typeDefs, resolvers })` con el esquema de prueba de la sección 2 del design (`usuarioDelContexto`, `falla`, `prohibido` y la mutación `marcar` con contador). Mientras no exista `crearApp`, ni `/graphql`, fallan todos los tests menos CA-2.
    openspec\changes\servidor-graphql\tasks.md:30:Los tests en rojo se verifican corriendo cada archivo directamente, sin reconstruir la imagen:
    openspec\changes\servidor-graphql\tasks.md:31:- `docker compose exec app node --import tsx --test tests/servidor-graphql.test.ts`
    openspec\changes\servidor-graphql\tasks.md:32:- `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts`
    openspec\changes\servidor-graphql\tasks.md:34:### `tests/servidor-graphql.test.ts` (`npm test`)
    openspec\changes\servidor-graphql\tasks.md:36:- [ ] 2.1 Test (rojo): `CA-1: responde la primera petición hecha justo después de crearApp` (design, sección 1: arranque en segundo plano). Llama a `crearApp` dentro del test y, sin esperar, envía `{ __typename }` por POST. Espera 200 y `data.__typename` `"Query"`. Va antes que cualquier test del montaje. Verificar que falle.
    openspec\changes\servidor-graphql\tasks.md:38:- [ ] 2.3 Test: `CA-2: /api/salud responde 200 y una ruta inexistente bajo /api responde 404`, con la app real. Es un test de no regresión: **pasa desde el principio**, y lo que importa es que siga pasando después del montaje (3.3). Anotarlo así en el PR.
    openspec\changes\servidor-graphql\tasks.md:40:  - `CA-3: con cookie sid válida el resolver recibe el usuario de la sesión`. Se inicia sesión con `POST /api/auth/login` usando los helpers de `tests/helpers.ts`, y `usuarioDelContexto` devuelve `ctx.usuario?.usuario`.
    openspec\changes\servidor-graphql\tasks.md:41:  - `CA-4: sin cookie, con cookie vencida o desconocida el contexto tiene usuario null`, en tres casos. La sesión vencida se arma con `sesiones.set(..., { expiraEn: Date.now() - 1000 })`, como en `tests/sesion-expiracion.test.ts`.
    openspec\changes\servidor-graphql\tasks.md:46:### `tests/seguridad-graphql.test.ts` (`test:seguridad`)
    openspec\changes\servidor-graphql\tasks.md:59:  - `CA-12: ninguna respuesta de error incluye stacktrace y todas usan los mensajes fijos`, con un rechazo por CSRF, un error de validación y uno interno. El contenedor ya corre con `NODE_ENV: development`, y el test lo comprueba antes de ejecutarse.
    openspec\changes\servidor-graphql\tasks.md:89:  - `src/server.ts`, `tests/helpers.ts` y `tests/sesion-expiracion.test.ts` no cambian.
    openspec\changes\servidor-graphql\tasks.md:91:- [ ] 3.3 Verificar en verde con `docker compose exec app npm test`: 2.1 a 2.5 pasan, CA-2 sigue pasando y los tests existentes (incluido `tests/autorizacion.test.ts`) siguen en verde.
    openspec\changes\servidor-graphql\tasks.md:94:## 4. Seguridad (`test:seguridad`)
    openspec\changes\servidor-graphql\tasks.md:96:- [ ] 4.1 Registrar el estado antes de este grupo con `docker compose exec app npm run test:seguridad`.
    openspec\changes\servidor-graphql\tasks.md:101:  - `docker compose exec app npm run test:seguridad`: pasan 2.6, CA-5, CA-6, CA-7 y CA-16.
    openspec\changes\servidor-graphql\tasks.md:102:  - `docker compose exec app npm test`: los tests de `formatError` de `tests/autorizacion.test.ts` siguen en verde.
    openspec\changes\servidor-graphql\tasks.md:109:  Registrarla en `validationRules` en `src/graphql/servidor.ts`. Verificar con `docker compose exec app npm run test:seguridad` que pasen CA-13, CA-14, CA-15 y 2.10.
    openspec\changes\servidor-graphql\tasks.md:110:- [ ] 4.4 Agregar `hideSchemaDetailsFromClientErrors: true` en `src/graphql/servidor.ts` (falla 31, design, sección 4; el reparto de la falla lo confirma el grupo). Verificar con `docker compose exec app npm run test:seguridad` que CA-9 siga en verde, y con `docker compose exec app npm run typecheck`.
    openspec\changes\servidor-graphql\tasks.md:113:  > **Verificación manual provisoria: sin CA, pendiente de decisión del grupo.** Si el grupo aprueba el CA de introspección en producción (design, Open Questions), esta verificación se reemplaza por un test.
    openspec\changes\servidor-graphql\tasks.md:116:  docker compose exec -T -e NODE_ENV=production app node --import tsx -e "require('supertest')(require('./src/app').default).post('/graphql').send({ query: '{ __schema { queryType { name } } }' }).then((r) => { console.log(r.status, JSON.stringify(r.body)); process.exit(0); })"
    openspec\changes\servidor-graphql\tasks.md:125:- [ ] 5.1 Correr `docker compose exec app npm run typecheck` y verificar que termine sin errores. Verificar con `grep -nw "any" src/graphql/servidor.ts src/graphql/maximoAlias.ts src/app.ts tests/servidor-graphql.test.ts tests/seguridad-graphql.test.ts` que no haya `any` como tipo.
    openspec\changes\servidor-graphql\tasks.md:126:- [ ] 5.2 Correr `docker compose exec app npm test` y verificar que todo quede en verde, incluido `tests/servidor-graphql.test.ts`.
    openspec\changes\servidor-graphql\tasks.md:127:- [ ] 5.3 Correr `docker compose exec app npm run test:seguridad` y verificar que todo quede en verde, incluido `tests/seguridad-graphql.test.ts`. Comparar con la línea de base de 1.1.
    openspec\changes\servidor-graphql\tasks.md:137:  3. `test: servidor-graphql (rojo)`: archivos de tests y scripts de `package.json` del grupo 2.
    openspec\changes\cliente-graphql\design.md:54:- Antes del primer rojo, coordinar con E la disponibilidad de Vitest, el entorno Node, la ubicación y extensión de las pruebas y su inclusión en `npm test`. La configuración sigue pendiente.
    openspec\changes\cliente-graphql\proposal.md:25:La futura implementación usará la API del navegador y el contrato de `servidor-graphql` y `sesion`. Las pruebas unitarias dependerán de la infraestructura de Vitest a cargo de E. El cambio mantiene intactos el SDL y el servidor.
    openspec\changes\servidor-graphql\proposal.md:38:  - `tests/servidor-graphql.test.ts`, en `npm test`: CA-1 a CA-4 y CA-8.
    openspec\changes\servidor-graphql\proposal.md:39:  - `tests/seguridad-graphql.test.ts`, en `test:seguridad`: CA-5 a CA-7 y CA-9 a CA-16.
    openspec\changes\servidor-graphql\design.md:8:- `src/app.ts` crea la app de Express y la exporta como `default`. La usan `src/server.ts` (que llama a `app.listen`), `tests/helpers.ts` y `tests/sesion-expiracion.test.ts`.
    openspec\changes\servidor-graphql\design.md:10:- `crearContexto` (`src/graphql/contexto.ts`) y `formatError` (`src/graphql/seguridad.ts`) existen y tienen tests unitarios (change `autorizacion-rol`).
    openspec\changes\servidor-graphql\design.md:14:- `docker-compose.yml` corre la app con `NODE_ENV: development`. Los tests corren dentro del contenedor (`node:22-alpine`).
    openspec\changes\servidor-graphql\design.md:19:- Un único lugar donde se configura Apollo Server con las protecciones comunes, usado igual por la app real y por los tests.
    openspec\changes\servidor-graphql\design.md:21:- No cambiar cómo se importa la app en `src/server.ts` ni en los tests existentes.
    openspec\changes\servidor-graphql\design.md:40:  El `export default` mantiene la app real, así que `src/server.ts`, `tests/helpers.ts` y `tests/sesion-expiracion.test.ts` no cambian.
    openspec\changes\servidor-graphql\design.md:63:- `formatError` ya convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`. Falta agregar `BAD_REQUEST` → `BAD_USER_INPUT` (dec. 34). Es el único cambio en `seguridad.ts`, y su test unitario se agrega en el archivo de este change.
    openspec\changes\servidor-graphql\design.md:67:Test en `tests/servidor-graphql.test.ts` (`npm test`), como parte de CA-1: `CA-1: responde la primera petición hecha justo después de crearApp`. El test llama a `crearApp(...)` dentro del propio test y, sin esperar nada, envía `{ __typename }` por POST. Espera 200 y `data.__typename` `"Query"`. Usa una app recién creada porque la app del `export default` ya tuvo tiempo de arrancar cuando se importó el módulo.
    openspec\changes\servidor-graphql\design.md:74:Si al implementar el test de la primera petición falla dentro del contenedor, este diseño se revisa antes de seguir: la alternativa es una `crearApp` asíncrona con `await server.start()`, que obliga a cambiar `src/server.ts` y la forma de importar la app en los tests.
    openspec\changes\servidor-graphql\design.md:88:- Recibe también `typeDefs` porque los resolvers de prueba necesitan campos que no existen en el esquema real. Así los tests usan un esquema chico propio, y `schema.graphql` no cambia.
    openspec\changes\servidor-graphql\design.md:91:Esquema de prueba, en `tests/servidor-graphql.test.ts` y `tests/seguridad-graphql.test.ts`:
    openspec\changes\servidor-graphql\design.md:99:- **CA-4:** la misma consulta sin cookie, con una cookie de una sesión vencida y con una cookie inventada. La sesión vencida se arma como en `tests/sesion-expiracion.test.ts`, con `sesiones.set(..., { expiraEn: Date.now() - 1000 })`. En los tres casos el resolver devuelve `null`, porque `ctx.usuario` es `null`.
    openspec\changes\servidor-graphql\design.md:103:La app de prueba también sirve para los criterios que necesitan una mutación con efecto observable. El resolver de `marcar` suma uno a un contador del test:
    openspec\changes\servidor-graphql\design.md:137:- Cuentan todos los alias, de cualquier campo, incluido `__typename`. Por eso los tests de CA-13 y CA-14 pueden usar `__typename` con alias sin necesitar resolvers.
    openspec\changes\servidor-graphql\design.md:148:**Los CA de `test:seguridad` ya cubren lo mismo.** CA-5, CA-6, CA-7, CA-12 y CA-16 corren en `npm run test:seguridad` dentro del contenedor, o sea en Node 22, en cada corrida. El script `scripts/verificar-csrf.sh` sirve para una sola cosa: confirmar la dec. 34 en Node 22 contra la app real y con peticiones HTTP reales. Se corre **después de la tarea 4.2** de `tasks.md` (el cambio de `formatError` que convierte `BAD_REQUEST` en `BAD_USER_INPUT`), que es el primer momento en que puede dar ✔, y otra vez en la verificación final. No reemplaza a los tests ni forma parte de `test:seguridad` ni de `check:security`.
    openspec\changes\servidor-graphql\design.md:184:- **Arranque en segundo plano:** con el experimento de la sección 1, la primera petición funciona y un esquema roto hace fallar el arranque de la app. El único caso que queda es el de un plugin que falla al arrancar: `/graphql` responde un error interno mientras el resto de la app sigue levantada, y el detalle queda en el log. A cambio, no hay que cambiar `server.ts` ni cómo los tests importan la app.
    ## feat/consulta-pedido
    ✓ • 208ms

## Assistant

Revisé el proyecto y confirmé que estamos en `feat/consulta-pedido`.

Hay cuatro decisiones pendientes de aprobación manual que te dejé en el cuestionario sobre identificadores inválidos, pedidos inexistentes, privacidad REST y productos desactivados.

**Todavía no creé el change ni modifiqué archivos.** Espero tus respuestas para generar los cuatro artefactos con `openspec-propose` y ejecutar la validación estricta.

## User

Apruebo las siguientes decisiones:

- Pedido inexistente: devolver null sin errores.
- ID fuera del rango válido: devolver null sin errores y sin ejecutar SQL. Mantener BAD_USER_INPUT para errores de coerción de GraphQL.
- Preservar transitoriamente el contrato REST. Documentar la exposición de cliente como riesgo de seguridad pendiente de revisión por el equipo.
- Resolver los productos asociados a pedidos históricos aunque estén inactivos. Conservar los precios unitarios, subtotales y totales históricos sin recalcularlos con los precios actuales.

Documentá estas decisiones en design.md para su revisión en el PR e incorporá los criterios de aceptación y las tareas correspondientes.

Continuá con la creación del change consulta-pedido.

Validá con openspec validate consulta-pedido --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no modifiques decisiones.md ni hagas commits.

## Assistant

Voy a incorporar las cuatro decisiones en el diseño, los criterios y las tareas con `openspec-propose`. El cambio quedará pendiente de revisión manual.

## Activity

    $ $c='openspec/changes/consulta-pedido'; function Show-ChangeStatus { (openspec status --change consulta-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status,requires }; function Show-ArtifactInstructions($artifact) { openspec instructions $artifact --change consulta-pedido --json | ConvertFrom-Json | Select-Object resolvedOutputPath,template,instruction,rules | ConvertTo-Json }; git status -sb; if ((git branch --show-current) -eq 'feat/consulta-pedido') { openspec new change consulta-pedido; if ($LASTEXITCODE -eq 0) {openspec status --change consulta-pedido --json; Show-ArtifactInstructions proposal} }
    ## feat/consulta-pedido
    - Creating change 'consulta-pedido' with schema 'spec-driven'...
    Created change 'consulta-pedido' at openspec\changes\consulta-pedido/
    Schema: spec-driven
    Next: openspec status --change consulta-pedido
    {
      "changeName": "consulta-pedido",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "changesDir": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\consulta-pedido",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\consulta-pedido\\proposal.md",
          "existingOutputPaths": []
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\consulta-pedido\\specs\\**\\*.md",
          "existingOutputPaths": []
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\consulta-pedido\\design.md",
          "existingOutputPaths": []
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\consulta-pedido\\tasks.md",
          "existingOutputPaths": []
        }
      },
      "isPlanningComplete": false,
      "isComplete": false,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "Run openspec instructions proposal --change \"consulta-pedido\" --json before writing that artifact."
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
        "resolvedOutputPath":  "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4\\openspec\\changes\\consulta-pedido\\proposal.md",
        "template":  "# Proposal\n\n## Why\n\n\u003c!-- Explain the motivation for this change. What problem does this solve? Why now? --\u003e\n\n## What Changes\n\n\u003c!-- Describe what will change. Be specific about new capabilities, modifications, or removals. --\u003e\n\n## Capabilities\n\n### New Capabilities\n\u003c!-- Capabilities being introduced. Name each capability for a cohesive system\n     behavior that can own related requirements as the system evolves. Do not name\n     implementation tasks or proposal sections. Avoid broad catch-all names. Use\n     kebab-case for path segments you introduce (e.g., user-auth or identity/user-auth)\n     that follow the project\u0027s existing spec organization. Each creates\n     specs/\u003ccapability-path\u003e/spec.md. --\u003e\n- `\u003ccapability-path\u003e`: \u003cbrief description of what this capability covers\u003e\n\n### Modified Capabilities\n\u003c!-- Existing capabilities whose REQUIREMENTS are changing (not just implementation).\n     Only list here if spec-level behavior changes. Each needs a delta spec file.\n     Use the exact existing path under openspec/specs/. Leave empty if no requirement\n     changes. A change with no capabilities at all (pure refactor, tooling, docs)\n     must set `skip_specs: true` in its .openspec.yaml - openspec validate rejects\n     a zero-delta change without that marker. Do not invent a requirement just to\n     satisfy validation. --\u003e\n- `\u003cexisting-capability-path\u003e`: \u003cwhat requirement is changing\u003e\n\n## Impact\n\n\u003c!-- Affected code, APIs, dependencies, systems --\u003e\n",
        "instruction":  "Create the proposal document that establishes WHY this change is needed.\n\nSections:\n- **Why**: 1-2 sentences on the problem or opportunity. What problem does this solve? Why now?\n- **What Changes**: Bullet list of changes. Be specific about new capabilities, modifications, or removals. Mark breaking changes with **BREAKING**.\n- **Capabilities**: Identify which specs will be created or modified:\n  - **New Capabilities**: List capabilities being introduced. Each becomes a new `specs/\u003ccapability-path\u003e/spec.md`. Name each capability for a durable system behavior (for example, `user-auth`), not the work in this change (for example, `add-login-endpoint`). Choose a cohesive boundary that can own related requirements as the system evolves; avoid broad catch-all capabilities. Use kebab-case for path segments you introduce (e.g., `user-auth` or `identity/user-auth`) and follow the project\u0027s existing spec organization.\n  - **Modified Capabilities**: List existing capabilities whose REQUIREMENTS are changing. Only include if spec-level behavior changes (not just implementation details). Each needs a delta spec file. Use the exact existing path under `openspec/specs/`. Leave empty if no requirement changes.\n- **Impact**: Affected code, APIs, dependencies, or systems.\n\nIMPORTANT: The Capabilities section is critical. It creates the contract between\nproposal and specs phases. Research existing specs before filling this in:\nrun `openspec list --specs` for the project\u0027s capability inventory, then\n`openspec show \"\u003cspec-id\u003e\" --type spec --json --no-scenarios` for any that\nlook related - that returns a capability\u0027s purpose and requirement texts\nwithout pulling whole spec files into context. Append `--store \"\u003cid\u003e\"` to\nboth commands only for a registered standalone store, and keep `--type\nspec`: a change and a spec sharing a name is otherwise an ambiguous-item\nerror. `openspec list` without `--specs` lists in-flight changes, not\nspecs - it never shows what the project already covers. Reuse an existing\ncapability\u0027s exact path instead of introducing a near-duplicate name.\nThe filtered read is only an overview. Before deciding what is already\ncovered or what should change, read each relevant spec in full, including\nscenarios, with `openspec show \"\u003cspec-id\u003e\" --type spec` (same `--store` rule).\nEach capability listed here will need a corresponding spec file.\n\nEvery change must either declare at least one capability (new or\nmodified) or explicitly opt out of specs: `openspec validate` rejects a\nchange with zero deltas unless the change\u0027s `.openspec.yaml` sets\n`skip_specs: true`. Use `skip_specs: true` only when no spec-level\nbehavior changes (pure refactor, tooling, docs) - specs describe\nbehavior, so if behavior does not change, no spec should change either.\nDo not invent a requirement just to satisfy validation.\n\nKeep it concise (1-2 pages). Focus on the \"why\" not the \"how\" -\nimplementation details belong in design.md.\n\nThis is the foundation - specs, design, and tasks all build on this.\n",
        "rules":  null
    }
    ✓ • 3.01s

## Activity

    $ openspec list --specs; Get-ChildItem -Force openspec/changes/consulta-pedido -Name; rg '#### Scenario: CA-' openspec/changes/autorizacion-rol/specs/autorizacion/spec.md | Select-String 'cliente|Mesa.pedidos'
    No specs found.
    .openspec.yaml
    
    #### Scenario: CA-2 rechaza pedidos con rol CLIENTE con FORBIDDEN
    #### Scenario: CA-6 oculta cliente a un visitante sin sesión
    #### Scenario: CA-7 oculta cliente a un usuario con rol CLIENTE
    #### Scenario: CA-8 muestra cliente a un usuario con rol BARISTA
    #### Scenario: CA-9 muestra cliente a un usuario con rol ADMIN
    #### Scenario: CA-10 crearPedido sin sesión, sin mesaId y sin cliente
    #### Scenario: CA-13 cambiarMiContrasena con rol CLIENTE cambia solo la propia
    #### Scenario: CA-17 rechaza Mesa.pedidos sin sesión con UNAUTHENTICATED
    #### Scenario: CA-18 rechaza Mesa.pedidos con rol CLIENTE con FORBIDDEN
    #### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    
    
    ✓ • 1.04s

## Activity

    $ $c='openspec/changes/consulta-pedido'; function Show-ChangeStatus { (openspec status --change consulta-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status,requires }; function Show-ArtifactInstructions($artifact) { openspec instructions $artifact --change consulta-pedido --json | ConvertFrom-Json | Select-Object resolvedOutputPath,template,instruction,rules | ConvertTo-Json }; $ErrorActionPreference='Stop'; $p=Join-Path $c 'proposal.md'; if(Test-Path $p){throw 'Ya existe'};  [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Consulta pública de un pedido
        
        ## Why
        
        La funcionalidad 5 permite seguir un pedido sin iniciar sesión. Durante la migración a GraphQL, el detalle debe conservar los importes de la compra y proteger los datos del cliente y de otras mesas.
        
        ## What Changes
        
        - Resolver `pedido(id)` con estado, ítems y total históricos, incluso si se desactivó un producto.
        - Devolver null sin errores ante ausencia o ID fuera de dominio. Distinguir los errores de coerción del SDL.
        - Aplicar los permisos de `autorizacion-rol` en los campos sensibles y parametrizar las lecturas SQL.
        - Conservar REST transitoriamente y señalar la exposición de cliente para revisión del equipo.
        
        ## Capabilities
        
        ### New Capabilities
        
        - `consulta-pedido`: seguimiento público por identificador con privacidad por campo.
        
        ### Modified Capabilities
        
        Ninguna.
        
        ## Impact
        
        La implementación futura abarca los resolvers de consulta y campos anidados, el servicio de pedidos y las pruebas de integración. Depende del servidor GraphQL y de los controles de autorización compartidos. Se mantienen el SDL, la base, el front y las rutas REST.
        
        '@, [Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-ChangeStatus; Get-Content -Encoding UTF8 $p; foreach($a in 'design','specs'){ $i=openspec instructions $a --change consulta-pedido --json | ConvertFrom-Json; $i.template; $i.rules; $i.instruction.Substring(0,[Math]::Min(1050,$i.instruction.Length)) }
    
    Name        Length
    ----        ------
    proposal.md   1115
    
    
    
    id       status  requires
    --       ------  --------
    proposal done    {}
    specs    ready   {proposal}
    design   ready   {proposal}
    tasks    blocked {specs, design}
    
    
    # Consulta pública de un pedido
    
    ## Why
    
    La funcionalidad 5 permite seguir un pedido sin iniciar sesión. Durante la migración a GraphQL, el detalle debe conservar los importes de la compra y proteger los datos del cliente y de otras mesas.
    
    ## What Changes
    
    - Resolver `pedido(id)` con estado, ítems y total históricos, incluso si se desactivó un producto.
    - Devolver null sin errores ante ausencia o ID fuera de dominio. Distinguir los errores de coerción del SDL.
    - Aplicar los permisos de `autorizacion-rol` en los campos sensibles y parametrizar las lecturas SQL.
    - Conservar REST transitoriamente y señalar la exposición de cliente para revisión del equipo.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `consulta-pedido`: seguimiento público por identificador con privacidad por campo.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura abarca los resolvers de consulta y campos anidados, el servicio de pedidos y las pruebas de integración. Depende del servidor GraphQL y de los controles de autorización compartidos. Se mantienen el SDL, la base, el front y las rutas REST.
    # Design
    
    ## Context
    
    <!-- Current state and constraints that shape the approach. See proposal.md for motivation - don't restate it -->
    
    ## Goals / Non-Goals
    
    **Goals:**
    <!-- What this design aims to achieve -->
    
    **Non-Goals:**
    <!-- What is explicitly out of scope -->
    
    ## Decisions
    
    <!-- Key design decisions with rationale and alternatives considered -->
    
    ## Risks / Trade-offs
    
    <!-- Known risks and trade-offs -->
    
    Create the design document that explains HOW to implement the change.
    
    When to include design.md (create only if any apply):
    - Cross-cutting change (multiple services/modules) or new architectural pattern
    - New external dependency or significant data model changes
    - Security, performance, or migration complexity
    - Ambiguity that benefits from technical decisions before coding
    
    Sections:
    - **Context**: Only the current state and constraints needed to explain the approach. Reference the proposal for motivation instead of restating it (e.g., "See proposal.md - Why").
    - **Goals / Non-Goals**: What this design achieves and explicitly excludes. Don't restate the proposal's scope - add only design-level boundaries.
    - **Decisions**: Key technical choices with rationale (why X over Y?). Include alternatives considered for each decision.
    - **Risks / Trade-offs**: Known limitations, things that could go wrong. Format: [Risk] → Mitigation
    - **Migration Plan**: Steps to deploy, rollback strategy (if applicable)
    - **Open Questions**: Unknowns that
    # Spec Delta
    
    ## Purpose
    <!-- New capabilities only: one or two sentences (50+ characters) on what this capability is for. Delete this section for an existing capability. -->
    
    ## ADDED Requirements
    
    ### Requirement: <!-- requirement name -->
    <!-- requirement text -->
    
    #### Scenario: <!-- scenario name -->
    - **WHEN** <!-- condition -->
    - **THEN** <!-- expected outcome -->
    
    Cada requisito tiene al menos un escenario con el encabezado "#### Scenario: CA-N ...".
    Los escenarios usan GIVEN, WHEN y THEN.
    Los errores esperados indican su extensions.code.
    Create specification files that define WHAT the system should do.
    
    A spec is a behavior contract, not an implementation plan.
    
    Good spec content:
    - Observable behavior users or downstream systems rely on
    - Inputs, outputs, and error conditions
    - External constraints (security, privacy, reliability, compatibility)
    - Scenarios that can be tested or explicitly validated
    
    Avoid in specs:
    - Internal class/function names
    - Library or framework choices
    - Step-by-step implementation details
    - Detailed execution plans (those belong in design.md or tasks.md)
    
    Quick test: if the implementation can change without changing externally
    visible behavior, it likely does not belong in the spec.
    
    Create one spec file per capability listed in the proposal's Capabilities section.
    `<capability-path>` is the spec directory relative to `specs/` (for example,
    `user-auth` or `identity/user-auth`). Preserve the full path:
    - New capabilities: use the exact path from the proposal at `specs/<capability-path>/spec.md`. Any path segment newly introduced in the propo
    ✓ • 2.84s

## Assistant

Creé `proposal.md`. El SDL no expone `precioUnitario` en `ItemPedido`. Voy a documentar cómo comprobar que se conserva mediante el subtotal y el registro guardado, sin agregar campos al esquema.

## Activity

    $ $c='openspec/changes/consulta-pedido'; function Show-ChangeStatus { (openspec status --change consulta-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status,requires }; function Show-ArtifactInstructions($artifact) { openspec instructions $artifact --change consulta-pedido --json | ConvertFrom-Json | Select-Object resolvedOutputPath,template,instruction,rules | ConvertTo-Json }; $ErrorActionPreference='Stop'; $p=Join-Path $c 'design.md'; if(Test-Path $p){throw 'Ya existe'};  [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Diseño de la consulta pública
        
        ## Contexto
        
        La funcionalidad 5 usa este fragmento de `src/graphql/schema.graphql` (se omiten otras operaciones).
        
        ```graphql
        type Query {
          pedido(id: ID!): Pedido
        }
        enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
        type Pedido {
          id: ID!
          mesa: Mesa
          cliente: String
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
        ```
        
        ## Objetivo y límites
        
        Integrar la lectura con Apollo y el contexto por solicitud. Quedan fuera las mutaciones, el listado raíz, la migración del front y los cambios al SDL. Las pruebas REST de pedidos y las unitarias de autorización se complementarán con pruebas de punta a punta.
        
        ## Decisiones aprobadas para revisar en el PR
        
        1. **Ausencia.** Si la búsqueda válida no encuentra fila, devolver `data.pedido: null` sin errores. El campo admite null y el servicio ya lo devuelve. El 404 de REST no se traduce a NOT_FOUND.
        2. **Identificador.** Tras la coerción de ID!, aceptar dígitos decimales cuyo valor esté entre 1 y 2147483647 por la columna SERIAL. Validar la cadena completa y el rango antes de llamar al servicio. Fuera del dominio, devolver null sin errores y sin SQL de pedidos. Omitir el argumento, enviar null o un tipo incompatible falla antes del resolver con BAD_USER_INPUT.
        3. **REST transitorio.** Conservar la forma de respuesta y los estados de GET /api/pedidos/:id para el front. Revisar por separado la exposición del nombre del cliente.
        4. **Historia de compra.** Resolver incluso los productos inactivos asociados al pedido. Usar el precio_unitario persistido por línea multiplicado por cantidad para subtotal y leer pedidos.total directamente. Convertir NUMERIC a enteros en pesos sin redondear ni modificar la base. El SDL no expone precio unitario en ItemPedido. Verificarlo en la fila y por subtotal. Producto.precio pertenece al catálogo y no interviene en los importes históricos.
        
        ## Lectura y autorización
        
        Query.pedido es público. Delegar en `obtenerConItems` de `src/services/pedidos.service.ts`, que liga el ID mediante $1 en ambas consultas y corta si falta la cabecera. El JOIN solo aporta el nombre del producto. Completar Producto con DataLoader por solicitud y consulta por lote parametrizada, sin filtrar activos ni compartir caché con el catálogo público. Evitar una consulta por línea. Mantener los tipos generados y TypeScript estricto sin `any`.
        
        En los resolvers convertir mesa de texto a numero o null para retiro, creado_en a cadena ISO y los estados según la decisión 14.
        
        | Base | GraphQL |
        |---|---|
        | abierto | PENDIENTE |
        | preparando | EN_PREPARACION |
        | listo | LISTO |
        | entregado | ENTREGADO |
        | cancelado | CANCELADO |
        
        Aplicar `tieneRol` en Pedido.cliente y `requerirRol` en Mesa.pedidos antes de listar. Ambos admiten BARISTA, MOZO y ADMIN. Sin permiso, cliente vale null sin error. La lista no anulable propaga el error hasta mesa y conserva los campos hermanos del pedido. Reutilizar el contrato de filtrado por mesa, estado y límite (50 por defecto, máximo 100). Cubrir alias y fragmentos con los mismos controles. Referencias de autorizacion-rol para la consulta • CA-6 a CA-9 y CA-17 a CA-19.
        
        ## Errores
        
        Aplicar formatError (decisiones 30 y 31) sin reflejar entrada, SQL ni trazas.
        
        | Caso | extensions.code | Mensaje |
        |---|---|---|
        | Validación o coerción de ID! | BAD_USER_INPUT | Los datos enviados no son válidos. |
        | Mesa.pedidos sin sesión | UNAUTHENTICATED | Necesitás iniciar sesión. |
        | Mesa.pedidos con CLIENTE | FORBIDDEN | No tenés permisos para esta operación. |
        | Fallo inesperado de lectura | INTERNAL_SERVER_ERROR | Error interno. |
        
        ## Riesgos y migración
        
        **Riesgo de seguridad pendiente de revisión por el equipo.** GET /api/pedidos/:id entrega cliente sin sesión y el listado REST también expone datos. Los controles GraphQL no cubren esas rutas. Registrar el riesgo en el PR y acordar su corrección o retiro por separado. Evitar fijar la exposición como requisito de prueba.
        
        Coordinar servidor-graphql y los resolvers compartidos con crear-pedido y catalogo-productos. Los archivos de resolvers están vacíos en esta rama. Activar la consulta tras verificar permisos y compatibilidad. Para revertir, retirar su integración GraphQL y mantener REST sin migraciones de datos.
        
        '@, [Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-ChangeStatus; Get-Content -Encoding UTF8 $c/proposal.md; Get-Item $c | Select-Object FullName,LinkType
    
    Name      Length
    ----      ------
    design.md   4490
    
    
    
    id       status  requires
    --       ------  --------
    proposal done    {}
    specs    ready   {proposal}
    design   done    {proposal}
    tasks    blocked {specs, design}
    
    
    # Consulta pública de un pedido
    
    ## Why
    
    La funcionalidad 5 permite seguir un pedido sin iniciar sesión. Durante la migración a GraphQL, el detalle debe conservar los importes de la compra y proteger los datos del cliente y de otras mesas.
    
    ## What Changes
    
    - Resolver `pedido(id)` con estado, ítems y total históricos, incluso si se desactivó un producto.
    - Devolver null sin errores ante ausencia o ID fuera de dominio. Distinguir los errores de coerción del SDL.
    - Aplicar los permisos de `autorizacion-rol` en los campos sensibles y parametrizar las lecturas SQL.
    - Conservar REST transitoriamente y señalar la exposición de cliente para revisión del equipo.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `consulta-pedido`: seguimiento público por identificador con privacidad por campo.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura abarca los resolvers de consulta y campos anidados, el servicio de pedidos y las pruebas de integración. Depende del servidor GraphQL y de los controles de autorización compartidos. Se mantienen el SDL, la base, el front y las rutas REST.
    
    FullName                                                                                                          LinkT
                                                                                                                      ype
    --------                                                                                                          -----
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\consulta-pedido
    
    
    ✓ • 1.06s

## Assistant

Creé `design.md` con las cuatro decisiones y el riesgo de exposición en REST. Ahora voy a separar los criterios de acceso a `cliente` y `mesa.pedidos`, porque cada campo responde de forma distinta cuando falta autorización.

## Activity

    $ $c='openspec/changes/consulta-pedido'; function Show-ChangeStatus { (openspec status --change consulta-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status,requires }; function Show-ArtifactInstructions($artifact) { openspec instructions $artifact --change consulta-pedido --json | ConvertFrom-Json | Select-Object resolvedOutputPath,template,instruction,rules | ConvertTo-Json }; $ErrorActionPreference='Stop'; $p=Join-Path $c 'specs/consulta-pedido/spec.md'; if(Test-Path $p){throw 'Ya existe'}; if(Test-Path $c/specs){throw 'Revisar ruta'}; New-Item -ItemType Directory -Path $c/specs/consulta-pedido | Out-Null; [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Consulta pública de pedidos
        
        ## Purpose
        
        Permitir que cualquier visitante siga su compra y consulte los importes registrados sin acceder a datos restringidos.
        
        ## ADDED Requirements
        
        ### Requirement: Detalle público
        
        El sistema SHALL devolver el pedido solicitado sin exigir sesión.
        
        #### Scenario: CA-1 Consulta sin sesión
        
        - **GIVEN** un pedido de mesa 3 con dos líneas y un visitante
        - **WHEN** consulta pedido(id) con su ID como entero y como cadena
        - **THEN** ambas respuestas contienen el mismo ID, mesa.numero 3, fecha de creación, estado, productos, cantidades, subtotales y total sin errores.
        
        #### Scenario: CA-2 Retiro
        
        - **GIVEN** un pedido sin mesa
        - **WHEN** se solicita mesa { pedidos { id } } sin sesión
        - **THEN** mesa es null sin errores y se conserva el pedido.
        
        #### Scenario: CA-3 Estados
        
        - **GIVEN** pedidos en abierto, preparando, listo, entregado y cancelado
        - **WHEN** se consulta cada estado
        - **THEN** se obtiene respectivamente PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO y CANCELADO.
        
        ### Requirement: Identificación y errores
        
        El sistema SHALL distinguir la ausencia y el dominio del ID de los errores de GraphQL.
        
        #### Scenario: CA-4 Pedido inexistente
        
        - **GIVEN** un ID válido sin pedido
        - **WHEN** se consulta ese ID
        - **THEN** data.pedido es null sin errores y no se buscan ítems.
        
        #### Scenario: CA-5 ID fuera de dominio
        
        - **GIVEN** valores ID como "", "abc", "1.5", "1e2", " 1", "0", "-1" y "2147483648"
        - **WHEN** se consulta cada uno sin sesión
        - **THEN** data.pedido es null sin errores ni ejecución de SQL.
        
        #### Scenario: CA-6 Coerción o validación
        
        - **GIVEN** el argumento omitido, null, un booleano o una variable ID! con valor fraccionario
        - **WHEN** se envía cada consulta
        - **THEN** se rechaza antes del resolver con extensions.code BAD_USER_INPUT y «Los datos enviados no son válidos.» sin reflejar la entrada.
        
        #### Scenario: CA-7 SQL parametrizado
        
        - **GIVEN** los límites válidos 1 y 2147483647 y un pedido con ítems
        - **WHEN** se observan las lecturas de cada consulta
        - **THEN** ambos límites llegan a la búsqueda y todos los valores de pedido, ítems y productos se ligan como parámetros separados del SQL.
        
        #### Scenario: CA-8 Fallo inesperado
        
        - **GIVEN** un fallo interno simulado al leer la cabecera
        - **WHEN** se consulta un ID válido
        - **THEN** pedido es null con extensions.code INTERNAL_SERVER_ERROR y «Error interno.» sin SQL, trazas ni detalles técnicos.
        
        ### Requirement: Importes históricos
        
        El sistema SHALL conservar las líneas y los importes originales independientemente del catálogo actual.
        
        #### Scenario: CA-9 Cambio de precio
        
        - **GIVEN** dos unidades a 300 y una a 200 con total 800
        - **WHEN** cambian los precios del catálogo y se consulta el detalle
        - **THEN** los unitarios guardados siguen en 300 y 200, los subtotales son 600 y 200 y el total es 800.
        
        #### Scenario: CA-10 Producto desactivado
        
        - **GIVEN** un producto desactivado después de comprarlo
        - **WHEN** se piden producto { id nombre }, cantidad, subtotal y total
        - **THEN** el producto asociado sigue presente sin errores y se conservan la cantidad y los importes originales.
        
        #### Scenario: CA-11 Lectura por lote
        
        - **GIVEN** pedidos con una y varias líneas con productos distintos y repetidos
        - **WHEN** se solicitan los productos en solicitudes independientes
        - **THEN** cada línea conserva su producto y la cantidad de consultas de productos no crece por ítem ni se reutilizan datos entre solicitudes.
        
        ### Requirement: Privacidad por campo
        
        El sistema SHALL controlar cada acceso a Pedido.cliente y Mesa.pedidos incluso mediante alias o fragmentos.
        
        #### Scenario: CA-12 Cliente oculto sin sesión
        
        - **GIVEN** un pedido con cliente registrado
        - **WHEN** se consulta estado y cliente con alias sin sesión
        - **THEN** cliente bajo su alias es null sin errores, el nombre no aparece en la respuesta y el estado sigue visible.
        
        #### Scenario: CA-13 Cliente oculto con rol CLIENTE
        
        - **GIVEN** un pedido con cliente registrado
        - **WHEN** se consulta estado y cliente con alias con rol CLIENTE
        - **THEN** cliente bajo su alias es null sin errores, el nombre no aparece en la respuesta y el estado sigue visible.
        
        #### Scenario: CA-14 Personal autorizado
        
        - **GIVEN** sesiones BARISTA, MOZO y ADMIN
        - **WHEN** cada rol pide cliente en pedidos con y sin nombre
        - **THEN** recibe el nombre guardado o null si falta, sin errores.
        
        #### Scenario: CA-15 Lista restringida sin sesión
        
        - **GIVEN** un pedido con mesa y otros pedidos
        - **WHEN** se solicita estado y mesa.pedidos mediante un fragmento sin sesión
        - **THEN** extensions.code es UNAUTHENTICATED, mesa queda en null, el estado permanece y no se consultan ni exponen los otros pedidos.
        
        #### Scenario: CA-16 Lista restringida con rol CLIENTE
        
        - **GIVEN** un pedido con mesa y otros pedidos
        - **WHEN** se solicita estado y mesa.pedidos mediante un fragmento con rol CLIENTE
        - **THEN** extensions.code es FORBIDDEN, mesa queda en null, el estado permanece y no se consultan ni exponen los otros pedidos.
        
        #### Scenario: CA-17 Mesa autorizada
        
        - **GIVEN** pedidos de dos mesas y sesiones BARISTA, MOZO y ADMIN
        - **WHEN** cada rol solicita mesa.pedidos desde el detalle
        - **THEN** obtiene solo pedidos de esa mesa sin errores y se respetan el filtro de estado y el límite solicitado dentro del rango permitido.
        
        ### Requirement: Compatibilidad transitoria
        
        El sistema SHALL mantener el contrato REST de detalle durante la migración.
        
        #### Scenario: CA-18 Detalle REST
        
        - **GIVEN** la consulta GraphQL disponible
        - **WHEN** el front usa GET /api/pedidos/:id con un ID existente, uno no numérico y uno válido ausente
        - **THEN** se mantienen el 200 con el formato previo de pedido e ítems, el 400 y el 404 respectivamente.
        
        '@, [Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-ChangeStatus; $i=openspec instructions tasks --change consulta-pedido --json | ConvertFrom-Json; $i.template; $i.rules; $i.instruction; Get-Content -Encoding UTF8 $c/design.md,$p | Select-String '^#|^\d\.'
    
    Name    Length
    ----    ------
    spec.md   5757
    
    
    
    id       status requires
    --       ------ --------
    proposal done   {}
    specs    done   {proposal}
    design   done   {proposal}
    tasks    ready  {specs, design}
    
    
    # Tasks
    
    ## 1. <!-- Task Group Name -->
    
    - [ ] 1.1 <!-- Task description -->
    - [ ] 1.2 <!-- Task description -->
    
    ## 2. <!-- Task Group Name -->
    
    - [ ] 2.1 <!-- Task description -->
    - [ ] 2.2 <!-- Task description -->
    
    Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N.
    Create the task list that breaks down the implementation work.
    
    Before writing tasks, check design.md for Open Questions. If any of them
    would change what gets built, resolve them with the user first - do not
    bake an unstated assumption into the task list.
    
    **IMPORTANT: Follow the template below for tracked tasks.** The apply phase parses
    checkbox format to track progress. A box holding only `x` counts as done,
    upper or lower case and with any spacing, so `- [ x]` is done too. Every
    other marker, including `- [~]`, `- [-]` and an empty `- []`, reads as
    unfinished. A line with no checkbox is not tracked at all.
    
    Guidelines:
    - Group related tracked tasks under ## numbered headings
    - Each tracked task MUST be a checkbox: `- [ ] X.Y Task description`
    - Tasks should be small enough to complete in one session
    - Order tasks by dependency (what must be done first?)
    - Track implementation and verification work that can be completed before
      archive. If the requested workflow includes archive or work that requires
      this change to be archived, preserve those steps as plain bullets in an
      optional `## Workflow follow-up` section at the end of tasks.md. These
      bullets are reference information outside tracked task progress.
    - Each task MUST state how to verify completion (a test, command,
      observable behavior, or delivered artifact). Put the verification in
      that task's checkbox description. Use a separate verification task only
      when it checks broader integration or system behavior that spans
      multiple implementation tasks.
    - Each task group MUST land the tests and documentation its own work
      calls for. Do NOT collect testing or documentation into a final group -
      when a late group first exercises work from an early one, the failures
      cascade back through every group in between and force rework. A group
      whose work calls for neither, such as scaffolding or dependency setup,
      carries neither. A final group is for integration checks only, not for
      the tests and docs an earlier group owed.
    
    Example:
    ```
    # Tasks
    
    ## 1. Setup
    
    - [ ] 1.1 Create new module structure and verify expected files are present
    - [ ] 1.2 Add dependencies to package.json and verify package installation succeeds
    
    ## 2. Core Implementation
    
    - [ ] 2.1 Implement data export function and verify the export test passes
    - [ ] 2.2 Add CSV formatting utilities and verify unit tests cover quoting and delimiters
    - [ ] 2.3 Document the export API in docs/export.md and verify the documented command runs as written
    ```
    
    When applicable, append workflow follow-up as plain bullets, for example:
    ```
    ## Workflow follow-up
    
    - Archive the change after the project's review requirements are satisfied.
    - Verify the archived result.
    ```
    
    Reference specs for what needs to be built, design for how to build it.
    
    
    # Diseño de la consulta pública
    ## Contexto
    ## Objetivo y límites
    ## Decisiones aprobadas para revisar en el PR
    1. **Ausencia.** Si la búsqueda válida no encuentra fila, devolver `data.pedido: null` sin errores. El campo admite
    null y el servicio ya lo devuelve. El 404 de REST no se traduce a NOT_FOUND.
    2. **Identificador.** Tras la coerción de ID!, aceptar dígitos decimales cuyo valor esté entre 1 y 2147483647 por la
    columna SERIAL. Validar la cadena completa y el rango antes de llamar al servicio. Fuera del dominio, devolver null
    sin errores y sin SQL de pedidos. Omitir el argumento, enviar null o un tipo incompatible falla antes del resolver con
    BAD_USER_INPUT.
    3. **REST transitorio.** Conservar la forma de respuesta y los estados de GET /api/pedidos/:id para el front. Revisar
    por separado la exposición del nombre del cliente.
    4. **Historia de compra.** Resolver incluso los productos inactivos asociados al pedido. Usar el precio_unitario
    persistido por línea multiplicado por cantidad para subtotal y leer pedidos.total directamente. Convertir NUMERIC a
    enteros en pesos sin redondear ni modificar la base. El SDL no expone precio unitario en ItemPedido. Verificarlo en la
    fila y por subtotal. Producto.precio pertenece al catálogo y no interviene en los importes históricos.
    ## Lectura y autorización
    ## Errores
    ## Riesgos y migración
    # Consulta pública de pedidos
    ## Purpose
    ## ADDED Requirements
    ### Requirement: Detalle público
    #### Scenario: CA-1 Consulta sin sesión
    #### Scenario: CA-2 Retiro
    #### Scenario: CA-3 Estados
    ### Requirement: Identificación y errores
    #### Scenario: CA-4 Pedido inexistente
    #### Scenario: CA-5 ID fuera de dominio
    #### Scenario: CA-6 Coerción o validación
    #### Scenario: CA-7 SQL parametrizado
    #### Scenario: CA-8 Fallo inesperado
    ### Requirement: Importes históricos
    #### Scenario: CA-9 Cambio de precio
    #### Scenario: CA-10 Producto desactivado
    #### Scenario: CA-11 Lectura por lote
    ### Requirement: Privacidad por campo
    #### Scenario: CA-12 Cliente oculto sin sesión
    #### Scenario: CA-13 Cliente oculto con rol CLIENTE
    #### Scenario: CA-14 Personal autorizado
    #### Scenario: CA-15 Lista restringida sin sesión
    #### Scenario: CA-16 Lista restringida con rol CLIENTE
    #### Scenario: CA-17 Mesa autorizada
    ### Requirement: Compatibilidad transitoria
    #### Scenario: CA-18 Detalle REST
    
    
    ✓ • 2.08s

## Assistant

Creé `spec.md` con 18 criterios. Voy a vincularlos con los ciclos RED → GREEN y verificar que OpenSpec acepte el cambio completo.

## Activity

    $ $c='openspec/changes/consulta-pedido'; function Show-ChangeStatus { (openspec status --change consulta-pedido --json | ConvertFrom-Json).artifacts | Format-Table id,status,requires }; function Show-ArtifactInstructions($artifact) { openspec instructions $artifact --change consulta-pedido --json | ConvertFrom-Json | Select-Object resolvedOutputPath,template,instruction,rules | ConvertTo-Json }; $ErrorActionPreference='Stop'; $p=Join-Path $c 'tasks.md'; if(Test-Path $p){throw 'Ya existe'};  [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Tareas de consulta-pedido
        
        Requerir aprobación manual antes de implementar cada cambio. Seguir AGENTS.md con spec, test en rojo y funcionalidad en verde. Un test por criterio con nombre que empiece por `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Registrar los fallos esperados en RED y conservar las regresiones que ya pasen. Nunca modificar pruebas para hacerlas pasar.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar aprobación en el PR y disponibilidad de Apollo, tipos generados, contexto y controles de rol. Registrar el resultado inicial de los comandos del grupo 5. Usar datos aislados y restaurarlos sin vaciar tablas compartidas.
        
        ## 2. Identificadores y compatibilidad
        
        - [ ] 2.1 RED para CA-4, CA-5, CA-6, CA-8 y CA-18. Incluir las pruebas en npm test. Comprobar ausencia, cero SQL ante ID inválido, coerción, fallo simulado y respuestas REST. Registrar qué falla por falta del resolver usando un ID existente para el fallo simulado.
        - [ ] 2.2 GREEN para CA-4, CA-5, CA-6, CA-8 y CA-18. Validar antes del servicio, conservar null para ausencia y aplicar formatError. Verificar los cinco criterios y la suite REST. Registrar en el PR la exposición transitoria de cliente y pedir revisión al equipo sin convertirla en una aserción.
        
        ## 3. Detalle histórico y privacidad
        
        - [ ] 3.1 RED para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Consultar por HTTP, observar parámetros y contar lecturas con varias líneas. Verificar fallos de mapeo y comparar precios persistidos antes y después de modificar y desactivar un producto de prueba.
        - [ ] 3.2 RED para CA-12, CA-13 y CA-14. Citar CA-6 a CA-9 de autorizacion-rol y comprobar con alias el resultado para cada rol y sin sesión. Verificar también cliente ausente.
        - [ ] 3.3 GREEN para CA-12, CA-13 y CA-14. Proteger Pedido.cliente con tieneRol antes de exponer el detalle. Verificar que el nombre nunca aparece sin permiso y repetir la matriz al integrar la lectura.
        - [ ] 3.4 GREEN para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Integrar obtenerConItems, mapear estados, mesa y fecha, cargar productos por lote parametrizado por solicitud incluyendo inactivos y usar importes guardados. Verificar todo el grupo y el contrato REST en verde.
        
        ## 4. Acceso anidado
        
        - [ ] 4.1 RED para CA-15, CA-16 y CA-17. Citar CA-17 a CA-19 de autorizacion-rol. Usar fragmentos y dos mesas, verificar códigos, propagación hasta mesa, ausencia de lecturas prohibidas y resultados del personal.
        - [ ] 4.2 GREEN para CA-15, CA-16 y CA-17. Aplicar requerirRol antes de listar por mesa con parámetros, estado y límite. Verificar los tres escenarios y los campos hermanos del pedido.
        
        ## 5. Integración
        
        - [ ] 5.1 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 18 criterios, la suite funcional y los tipos en verde.
        - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Verificar la batería en verde y el cierre con ✔. Comparar con el estado inicial y señalar validación, permisos y errores para revisión.
        
        '@, [Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-ChangeStatus; openspec validate consulta-pedido --strict; openspec status --change consulta-pedido; git status --short -uall
    
    Name     Length
    ----     ------
    tasks.md   3124
    
    
    
    id       status requires
    --       ------ --------
    proposal done   {}
    specs    done   {proposal}
    design   done   {proposal}
    tasks    done   {specs, design}
    
    
    Change 'consulta-pedido' is valid
    - Loading change status...
    Change: consulta-pedido
    Schema: spec-driven
    Change root: C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\consulta-pedido
    Progress: 4/4 artifacts complete
    
    [x] proposal
    [x] specs
    [x] design
    [x] tasks
    
    All planning artifacts complete!
    Next: openspec instructions apply --change "consulta-pedido" --json
    ?? openspec/changes/consulta-pedido/.openspec.yaml
    ?? openspec/changes/consulta-pedido/design.md
    ?? openspec/changes/consulta-pedido/proposal.md
    ?? openspec/changes/consulta-pedido/specs/consulta-pedido/spec.md
    ?? openspec/changes/consulta-pedido/tasks.md
    ✓ • 2.89s

## Activity

    $ docker compose exec app npm test 2>&1 | Select-Object -Last 10
      ...
    1..25
    # tests 48
    # suites 5
    # pass 48
    # fail 0
    # cancelled 0
    # skipped 0
    # todo 0
    # duration_ms 6746.888193
    ✓ • 7.18s

## Assistant

Creé el change **`consulta-pedido`** en la rama `feat/consulta-pedido` mediante `openspec-propose`.

### Artefactos generados

- [proposal.md](openspec/changes/consulta-pedido/proposal.md) — Alcance de la funcionalidad 5.
- [design.md](openspec/changes/consulta-pedido/design.md) — Fragmento SDL, diseño técnico, errores y las cuatro decisiones aprobadas.
- [spec.md](openspec/changes/consulta-pedido/specs/consulta-pedido/spec.md) — 18 criterios de aceptación GIVEN / WHEN / THEN.
- [tasks.md](openspec/changes/consulta-pedido/tasks.md) — Ciclos RED → GREEN vinculados a los criterios.

### Verificación

| Control | Resultado |
|---|---|
| `openspec validate consulta-pedido --strict` | ✅ Válido |
| Artefactos OpenSpec | ✅ 4/4 |
| Tests funcionales existentes | ✅ 48/48 |

Quedaron documentados para revisión la validación de identificadores, los permisos, los errores, los importes históricos y el riesgo de exposición de `cliente` mediante REST.

No implementé código, escribí tests nuevos, instalé dependencias, modifiqué otros changes ni `decisiones.md`, ni hice commits.

**Estado: pendiente de aprobación manual.**

## User

Retomá el change consulta-pedido en la rama feat/consulta-pedido.

Revisé los cuatro artefactos. Ajustá lo siguiente antes del PR:

CA-11: conservar la lectura de productos por lote parametrizado, reservando la implementación de DataLoader, su caché por solicitud y sus pruebas específicas para el change de la funcionalidad 10.

CA-17: conservar los requisitos de autorización y documentar la dependencia con el futuro change de gestión de pedidos, evitando duplicar la lógica de listado.

Reordenar las tareas para garantizar la privacidad de Pedido.cliente desde la primera exposición pública del pedido.

Aclarar que CA-5 exige ausencia de consultas SQL relacionadas con el pedido, no necesariamente de toda la infraestructura.

Conservá los 18 criterios y las cuatro decisiones aprobadas.Validá con openspec validate consulta-pedido --strict.

Aprobación manual para cada cambio. Modificá únicamente los artefactos del change. No implementes código, no escribas tests, no marques tareas ni hagas commits.

## Assistant

Voy a usar `openspec-update-change` para revisar los cuatro artefactos y ajustar las dependencias y el orden de las tareas. Después verificaré los 18 criterios, las cuatro decisiones y la validación estricta.

## Activity

    $ git status -sb; Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-update-change/SKILL.md; $c='openspec/changes/consulta-pedido'; Get-ChildItem $c -Recurse -Filter '*.md' | ForEach-Object {Get-Content -Encoding UTF8 $_.FullName | Select-String 'lote|cach|DataLoader|solicitud|SQL|mesa|Mesa|CA-11|CA-17|cliente|\[ \]' }
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ git status -sb; Get-Content -Encoding UTF8 C:/Users/alefa/.agents/skills/openspec-update-change/SKILL.md; $c='openspec/changes/consulta-pedido'; Get-ChildItem $c -Recurse -Filter '*.md' | ForEach-Object {Get-Content -Encoding UTF8 $_.FullName | Select-String 'lote|cach|DataLoader|solicitud|SQL|mesa|Mesa|CA-11|CA-17|cliente|\[ \]' }
    ## feat/consulta-pedido
    ?? openspec/changes/consulta-pedido/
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
    
      mesa: Mesa
      cliente: String
    type Mesa {
    Integrar la lectura con Apollo y el contexto por solicitud. Quedan fuera las mutaciones, el listado raíz, la migración
    del front y los cambios al SDL. Las pruebas REST de pedidos y las unitarias de autorización se complementarán con
    pruebas de punta a punta.
    2. **Identificador.** Tras la coerción de ID!, aceptar dígitos decimales cuyo valor esté entre 1 y 2147483647 por la
    columna SERIAL. Validar la cadena completa y el rango antes de llamar al servicio. Fuera del dominio, devolver null
    sin errores y sin SQL de pedidos. Omitir el argumento, enviar null o un tipo incompatible falla antes del resolver con
    BAD_USER_INPUT.
    3. **REST transitorio.** Conservar la forma de respuesta y los estados de GET /api/pedidos/:id para el front. Revisar
    por separado la exposición del nombre del cliente.
    Query.pedido es público. Delegar en `obtenerConItems` de `src/services/pedidos.service.ts`, que liga el ID mediante $1
    en ambas consultas y corta si falta la cabecera. El JOIN solo aporta el nombre del producto. Completar Producto con
    DataLoader por solicitud y consulta por lote parametrizada, sin filtrar activos ni compartir caché con el catálogo
    público. Evitar una consulta por línea. Mantener los tipos generados y TypeScript estricto sin `any`.
    En los resolvers convertir mesa de texto a numero o null para retiro, creado_en a cadena ISO y los estados según la
    decisión 14.
    Aplicar `tieneRol` en Pedido.cliente y `requerirRol` en Mesa.pedidos antes de listar. Ambos admiten BARISTA, MOZO y
    ADMIN. Sin permiso, cliente vale null sin error. La lista no anulable propaga el error hasta mesa y conserva los
    campos hermanos del pedido. Reutilizar el contrato de filtrado por mesa, estado y límite (50 por defecto, máximo 100).
    Cubrir alias y fragmentos con los mismos controles. Referencias de autorizacion-rol para la consulta • CA-6 a CA-9 y
    CA-17 a CA-19.
    Aplicar formatError (decisiones 30 y 31) sin reflejar entrada, SQL ni trazas.
    | Mesa.pedidos sin sesión | UNAUTHENTICATED | Necesitás iniciar sesión. |
    | Mesa.pedidos con CLIENTE | FORBIDDEN | No tenés permisos para esta operación. |
    **Riesgo de seguridad pendiente de revisión por el equipo.** GET /api/pedidos/:id entrega cliente sin sesión y el
    listado REST también expone datos. Los controles GraphQL no cubren esas rutas. Registrar el riesgo en el PR y acordar
    su corrección o retiro por separado. Evitar fijar la exposición como requisito de prueba.
    La funcionalidad 5 permite seguir un pedido sin iniciar sesión. Durante la migración a GraphQL, el detalle debe
    conservar los importes de la compra y proteger los datos del cliente y de otras mesas.
    - Aplicar los permisos de `autorizacion-rol` en los campos sensibles y parametrizar las lecturas SQL.
    - Conservar REST transitoriamente y señalar la exposición de cliente para revisión del equipo.
    - [ ] 1.1 Confirmar aprobación en el PR y disponibilidad de Apollo, tipos generados, contexto y controles de rol.
    Registrar el resultado inicial de los comandos del grupo 5. Usar datos aislados y restaurarlos sin vaciar tablas
    compartidas.
    - [ ] 2.1 RED para CA-4, CA-5, CA-6, CA-8 y CA-18. Incluir las pruebas en npm test. Comprobar ausencia, cero SQL ante
    ID inválido, coerción, fallo simulado y respuestas REST. Registrar qué falla por falta del resolver usando un ID
    existente para el fallo simulado.
    - [ ] 2.2 GREEN para CA-4, CA-5, CA-6, CA-8 y CA-18. Validar antes del servicio, conservar null para ausencia y
    aplicar formatError. Verificar los cinco criterios y la suite REST. Registrar en el PR la exposición transitoria de
    cliente y pedir revisión al equipo sin convertirla en una aserción.
    - [ ] 3.1 RED para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Consultar por HTTP, observar parámetros y contar
    lecturas con varias líneas. Verificar fallos de mapeo y comparar precios persistidos antes y después de modificar y
    desactivar un producto de prueba.
    - [ ] 3.2 RED para CA-12, CA-13 y CA-14. Citar CA-6 a CA-9 de autorizacion-rol y comprobar con alias el resultado para
    cada rol y sin sesión. Verificar también cliente ausente.
    - [ ] 3.3 GREEN para CA-12, CA-13 y CA-14. Proteger Pedido.cliente con tieneRol antes de exponer el detalle. Verificar
    que el nombre nunca aparece sin permiso y repetir la matriz al integrar la lectura.
    - [ ] 3.4 GREEN para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Integrar obtenerConItems, mapear estados, mesa y
    fecha, cargar productos por lote parametrizado por solicitud incluyendo inactivos y usar importes guardados. Verificar
    todo el grupo y el contrato REST en verde.
    - [ ] 4.1 RED para CA-15, CA-16 y CA-17. Citar CA-17 a CA-19 de autorizacion-rol. Usar fragmentos y dos mesas,
    verificar códigos, propagación hasta mesa, ausencia de lecturas prohibidas y resultados del personal.
    - [ ] 4.2 GREEN para CA-15, CA-16 y CA-17. Aplicar requerirRol antes de listar por mesa con parámetros, estado y
    límite. Verificar los tres escenarios y los campos hermanos del pedido.
    - [ ] 5.1 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 18
    criterios, la suite funcional y los tipos en verde.
    - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run
    check:security`. Verificar la batería en verde y el cierre con ✔. Comparar con el estado inicial y señalar validación,
    permisos y errores para revisión.
    - **GIVEN** un pedido de mesa 3 con dos líneas y un visitante
    - **THEN** ambas respuestas contienen el mismo ID, mesa.numero 3, fecha de creación, estado, productos, cantidades,
    subtotales y total sin errores.
    - **GIVEN** un pedido sin mesa
    - **WHEN** se solicita mesa { pedidos { id } } sin sesión
    - **THEN** mesa es null sin errores y se conserva el pedido.
    - **THEN** data.pedido es null sin errores ni ejecución de SQL.
    #### Scenario: CA-7 SQL parametrizado
    - **THEN** ambos límites llegan a la búsqueda y todos los valores de pedido, ítems y productos se ligan como
    parámetros separados del SQL.
    - **THEN** pedido es null con extensions.code INTERNAL_SERVER_ERROR y «Error interno.» sin SQL, trazas ni detalles
    técnicos.
    #### Scenario: CA-11 Lectura por lote
    - **WHEN** se solicitan los productos en solicitudes independientes
    - **THEN** cada línea conserva su producto y la cantidad de consultas de productos no crece por ítem ni se reutilizan
    datos entre solicitudes.
    El sistema SHALL controlar cada acceso a Pedido.cliente y Mesa.pedidos incluso mediante alias o fragmentos.
    #### Scenario: CA-12 Cliente oculto sin sesión
    - **GIVEN** un pedido con cliente registrado
    - **WHEN** se consulta estado y cliente con alias sin sesión
    - **THEN** cliente bajo su alias es null sin errores, el nombre no aparece en la respuesta y el estado sigue visible.
    #### Scenario: CA-13 Cliente oculto con rol CLIENTE
    - **GIVEN** un pedido con cliente registrado
    - **WHEN** se consulta estado y cliente con alias con rol CLIENTE
    - **THEN** cliente bajo su alias es null sin errores, el nombre no aparece en la respuesta y el estado sigue visible.
    - **WHEN** cada rol pide cliente en pedidos con y sin nombre
    - **GIVEN** un pedido con mesa y otros pedidos
    - **WHEN** se solicita estado y mesa.pedidos mediante un fragmento sin sesión
    - **THEN** extensions.code es UNAUTHENTICATED, mesa queda en null, el estado permanece y no se consultan ni exponen
    los otros pedidos.
    #### Scenario: CA-16 Lista restringida con rol CLIENTE
    - **GIVEN** un pedido con mesa y otros pedidos
    - **WHEN** se solicita estado y mesa.pedidos mediante un fragmento con rol CLIENTE
    - **THEN** extensions.code es FORBIDDEN, mesa queda en null, el estado permanece y no se consultan ni exponen los
    otros pedidos.
    #### Scenario: CA-17 Mesa autorizada
    - **GIVEN** pedidos de dos mesas y sesiones BARISTA, MOZO y ADMIN
    - **WHEN** cada rol solicita mesa.pedidos desde el detalle
    - **THEN** obtiene solo pedidos de esa mesa sin errores y se respetan el filtro de estado y el límite solicitado
    dentro del rango permitido.
    
    
    ✓ • 215ms

## Assistant

Estoy usando `consulta-pedido` en `feat/consulta-pedido`. Para seleccionar otro cambio se usa `openspec-update-change <nombre>`. La guía pide confirmar cada artefacto antes de escribirlo. Te presentaré los ajustes juntos para que puedas aprobarlos por separado.

## Activity

    $ (openspec list --json | ConvertFrom-Json).root; $s=openspec status --change consulta-pedido --json | ConvertFrom-Json; $s.schemaName; $s.artifacts | Format-Table id,status; $s.artifactPaths.psobject.Properties.Value.existingOutputPaths; Get-Content -Encoding UTF8 $s.artifactPaths.psobject.Properties.Value.existingOutputPaths | Where-Object {$_ -notmatch 'lote|cach|DataLoader|solicitud|SQL|mesa|Mesa|CA-11|CA-17|cliente|\[ \]' -and $_}; (openspec instructions tasks --change consulta-pedido --json | ConvertFrom-Json).rules
    
    path                                                                             source
    ----                                                                             ------
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4 nearest
    spec-driven
    
    
    
    id       status
    --       ------
    proposal done
    specs    done
    design   done
    tasks    done
    
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\consulta-pedido\proposal.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\consulta-pedido\design.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\consulta-pedido\tasks.md
    # Consulta pública de un pedido
    ## Why
    ## What Changes
    - Resolver `pedido(id)` con estado, ítems y total históricos, incluso si se desactivó un producto.
    - Devolver null sin errores ante ausencia o ID fuera de dominio. Distinguir los errores de coerción del SDL.
    ## Capabilities
    ### New Capabilities
    - `consulta-pedido`: seguimiento público por identificador con privacidad por campo.
    ### Modified Capabilities
    Ninguna.
    ## Impact
    La implementación futura abarca los resolvers de consulta y campos anidados, el servicio de pedidos y las pruebas de integración. Depende del servidor GraphQL y de los controles de autorización compartidos. Se mantienen el SDL, la base, el front y las rutas REST.
    # Consulta pública de pedidos
    ## Purpose
    Permitir que cualquier visitante siga su compra y consulte los importes registrados sin acceder a datos restringidos.
    ## ADDED Requirements
    ### Requirement: Detalle público
    El sistema SHALL devolver el pedido solicitado sin exigir sesión.
    #### Scenario: CA-1 Consulta sin sesión
    - **WHEN** consulta pedido(id) con su ID como entero y como cadena
    #### Scenario: CA-2 Retiro
    #### Scenario: CA-3 Estados
    - **GIVEN** pedidos en abierto, preparando, listo, entregado y cancelado
    - **WHEN** se consulta cada estado
    - **THEN** se obtiene respectivamente PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO y CANCELADO.
    ### Requirement: Identificación y errores
    El sistema SHALL distinguir la ausencia y el dominio del ID de los errores de GraphQL.
    #### Scenario: CA-4 Pedido inexistente
    - **GIVEN** un ID válido sin pedido
    - **WHEN** se consulta ese ID
    - **THEN** data.pedido es null sin errores y no se buscan ítems.
    #### Scenario: CA-5 ID fuera de dominio
    - **GIVEN** valores ID como "", "abc", "1.5", "1e2", " 1", "0", "-1" y "2147483648"
    - **WHEN** se consulta cada uno sin sesión
    #### Scenario: CA-6 Coerción o validación
    - **GIVEN** el argumento omitido, null, un booleano o una variable ID! con valor fraccionario
    - **WHEN** se envía cada consulta
    - **THEN** se rechaza antes del resolver con extensions.code BAD_USER_INPUT y «Los datos enviados no son válidos.» sin reflejar la entrada.
    - **GIVEN** los límites válidos 1 y 2147483647 y un pedido con ítems
    - **WHEN** se observan las lecturas de cada consulta
    #### Scenario: CA-8 Fallo inesperado
    - **GIVEN** un fallo interno simulado al leer la cabecera
    - **WHEN** se consulta un ID válido
    ### Requirement: Importes históricos
    El sistema SHALL conservar las líneas y los importes originales independientemente del catálogo actual.
    #### Scenario: CA-9 Cambio de precio
    - **GIVEN** dos unidades a 300 y una a 200 con total 800
    - **WHEN** cambian los precios del catálogo y se consulta el detalle
    - **THEN** los unitarios guardados siguen en 300 y 200, los subtotales son 600 y 200 y el total es 800.
    #### Scenario: CA-10 Producto desactivado
    - **GIVEN** un producto desactivado después de comprarlo
    - **WHEN** se piden producto { id nombre }, cantidad, subtotal y total
    - **THEN** el producto asociado sigue presente sin errores y se conservan la cantidad y los importes originales.
    - **GIVEN** pedidos con una y varias líneas con productos distintos y repetidos
    ### Requirement: Privacidad por campo
    #### Scenario: CA-14 Personal autorizado
    - **GIVEN** sesiones BARISTA, MOZO y ADMIN
    - **THEN** recibe el nombre guardado o null si falta, sin errores.
    #### Scenario: CA-15 Lista restringida sin sesión
    ### Requirement: Compatibilidad transitoria
    El sistema SHALL mantener el contrato REST de detalle durante la migración.
    #### Scenario: CA-18 Detalle REST
    - **GIVEN** la consulta GraphQL disponible
    - **WHEN** el front usa GET /api/pedidos/:id con un ID existente, uno no numérico y uno válido ausente
    - **THEN** se mantienen el 200 con el formato previo de pedido e ítems, el 400 y el 404 respectivamente.
    # Diseño de la consulta pública
    ## Contexto
    La funcionalidad 5 usa este fragmento de `src/graphql/schema.graphql` (se omiten otras operaciones).
    ```graphql
    type Query {
      pedido(id: ID!): Pedido
    }
    enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
    type Pedido {
      id: ID!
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
      numero: Int!
      pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    }
    ```
    ## Objetivo y límites
    ## Decisiones aprobadas para revisar en el PR
    1. **Ausencia.** Si la búsqueda válida no encuentra fila, devolver `data.pedido: null` sin errores. El campo admite null y el servicio ya lo devuelve. El 404 de REST no se traduce a NOT_FOUND.
    4. **Historia de compra.** Resolver incluso los productos inactivos asociados al pedido. Usar el precio_unitario persistido por línea multiplicado por cantidad para subtotal y leer pedidos.total directamente. Convertir NUMERIC a enteros en pesos sin redondear ni modificar la base. El SDL no expone precio unitario en ItemPedido. Verificarlo en la fila y por subtotal. Producto.precio pertenece al catálogo y no interviene en los importes históricos.
    ## Lectura y autorización
    | Base | GraphQL |
    |---|---|
    | abierto | PENDIENTE |
    | preparando | EN_PREPARACION |
    | listo | LISTO |
    | entregado | ENTREGADO |
    | cancelado | CANCELADO |
    ## Errores
    | Caso | extensions.code | Mensaje |
    |---|---|---|
    | Validación o coerción de ID! | BAD_USER_INPUT | Los datos enviados no son válidos. |
    | Fallo inesperado de lectura | INTERNAL_SERVER_ERROR | Error interno. |
    ## Riesgos y migración
    Coordinar servidor-graphql y los resolvers compartidos con crear-pedido y catalogo-productos. Los archivos de resolvers están vacíos en esta rama. Activar la consulta tras verificar permisos y compatibilidad. Para revertir, retirar su integración GraphQL y mantener REST sin migraciones de datos.
    # Tareas de consulta-pedido
    Requerir aprobación manual antes de implementar cada cambio. Seguir AGENTS.md con spec, test en rojo y funcionalidad en verde. Un test por criterio con nombre que empiece por `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Registrar los fallos esperados en RED y conservar las regresiones que ya pasen. Nunca modificar pruebas para hacerlas pasar.
    ## 1. Preparación
    ## 2. Identificadores y compatibilidad
    ## 3. Detalle histórico y privacidad
    ## 4. Acceso anidado
    ## 5. Integración
    Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N.
    ✓ • 2.82s

## Assistant

¿Aprobás ajustar proposal.md para delimitar el alcance del PR? Incluir lectura por lote, reservar DataLoader para la funcionalidad 10 y señalar que el listado autorizado depende de gestión de pedidos.
- Aprobar proposal.md
- Conservar sin cambios

¿Aprobás ajustar spec.md? CA-5 excluirá SQL de infraestructura ajena al pedido. CA-11 verificará el lote parametrizado sin consultas por ítem. CA-17 verificará acceso del personal al listado de su mesa y remitirá filtros y límites a gestión de pedidos.
- Aprobar spec.md
- Conservar sin cambios

¿Aprobás ajustar design.md para exigir privacidad antes de publicar, reservar DataLoader, caché y sus pruebas para la funcionalidad 10 y delegar el listado autorizado al servicio futuro sin duplicarlo? Se conservarán las cuatro decisiones.
- Aprobar design.md
- Conservar sin cambios

¿Aprobás ajustar tasks.md? Primero RED → GREEN de Pedido.cliente con un pedido de prueba aislado, luego integración pública con verificación de roles desde la primera respuesta. Acotar SQL y lote, probar la delegación de CA-17 y dejar la integración real pendiente del listado compartido.
- Aprobar tasks.md
- Conservar sin cambios

## Assistant

Revisé los cuatro artefactos en `feat/consulta-pedido` y te envié las propuestas de ajuste para su aprobación individual, como requiere `openspec-update-change`.

Quedan pendientes tus confirmaciones para modificar los archivos y ejecutar la validación estricta.

No modifiqué archivos, implementé código, escribí tests, marqué tareas ni hice commits.

## User

Apruebo los cuatro ajustes propuestos.

Conservá los 18 criterios de aceptación y las cuatro decisiones originales.

Documentá explícitamente las dependencias pendientes de gestión de pedidos y DataLoader.

Aplicá los cambios y validá con openspec validate consulta-pedido --strict.

Mostrame el resumen de modificaciones, el nuevo orden de las tareas y el resultado de la validación.

No implementes código, no escribas tests, no marques tareas ni hagas commits.

## Assistant

Voy a aplicar los cuatro ajustes aprobados y verificar que se conserven los 18 criterios, las cuatro decisiones y todas las tareas sin marcar.

## Activity

    $ $ErrorActionPreference='Stop'; if((git branch --show-current) -ne 'feat/consulta-pedido'){throw 'Rama incorrecta'}; $s=openspec status --change consulta-pedido --json | ConvertFrom-Json; $p=$s.artifactPaths.proposal.existingOutputPaths[0]; $d=$s.artifactPaths.design.existingOutputPaths[0]; $a=$s.artifactPaths.specs.existingOutputPaths[0]; $t=$s.artifactPaths.tasks.existingOutputPaths[0]; git status -sb; Get-Content -Encoding UTF8 $t
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $ErrorActionPreference='Stop'; if((git branch --show-current) -ne 'feat/consulta-pedido'){throw 'Rama incorrecta'}; $s=openspec status --change consulta-pedido --json | ConvertFrom-Json; $p=$s.artifactPaths.proposal.existingOutputPaths[0]; $d=$s.artifactPaths.design.existingOutputPaths[0]; $a=$s.artifactPaths.specs.existingOutputPaths[0]; $t=$s.artifactPaths.tasks.existingOutputPaths[0]; git status -sb; Get-Content -Encoding UTF8 $t; Select-String -Path $a,$d -Pattern 'ejecución de SQL|solicitudes|lote|Reutilizar|obtiene solo'
    ## feat/consulta-pedido
    ?? openspec/changes/consulta-pedido/
    # Tareas de consulta-pedido
    
    Requerir aprobación manual antes de implementar cada cambio. Seguir AGENTS.md con spec, test en rojo y funcionalidad en verde. Un test por criterio con nombre que empiece por `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Registrar los fallos esperados en RED y conservar las regresiones que ya pasen. Nunca modificar pruebas para hacerlas pasar.
    
    ## 1. Preparación
    
    - [ ] 1.1 Confirmar aprobación en el PR y disponibilidad de Apollo, tipos generados, contexto y controles de rol. Registrar el resultado inicial de los comandos del grupo 5. Usar datos aislados y restaurarlos sin vaciar tablas compartidas.
    
    ## 2. Identificadores y compatibilidad
    
    - [ ] 2.1 RED para CA-4, CA-5, CA-6, CA-8 y CA-18. Incluir las pruebas en npm test. Comprobar ausencia, cero SQL ante ID inválido, coerción, fallo simulado y respuestas REST. Registrar qué falla por falta del resolver usando un ID existente para el fallo simulado.
    - [ ] 2.2 GREEN para CA-4, CA-5, CA-6, CA-8 y CA-18. Validar antes del servicio, conservar null para ausencia y aplicar formatError. Verificar los cinco criterios y la suite REST. Registrar en el PR la exposición transitoria de cliente y pedir revisión al equipo sin convertirla en una aserción.
    
    ## 3. Detalle histórico y privacidad
    
    - [ ] 3.1 RED para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Consultar por HTTP, observar parámetros y contar lecturas con varias líneas. Verificar fallos de mapeo y comparar precios persistidos antes y después de modificar y desactivar un producto de prueba.
    - [ ] 3.2 RED para CA-12, CA-13 y CA-14. Citar CA-6 a CA-9 de autorizacion-rol y comprobar con alias el resultado para cada rol y sin sesión. Verificar también cliente ausente.
    - [ ] 3.3 GREEN para CA-12, CA-13 y CA-14. Proteger Pedido.cliente con tieneRol antes de exponer el detalle. Verificar que el nombre nunca aparece sin permiso y repetir la matriz al integrar la lectura.
    - [ ] 3.4 GREEN para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Integrar obtenerConItems, mapear estados, mesa y fecha, cargar productos por lote parametrizado por solicitud incluyendo inactivos y usar importes guardados. Verificar todo el grupo y el contrato REST en verde.
    
    ## 4. Acceso anidado
    
    - [ ] 4.1 RED para CA-15, CA-16 y CA-17. Citar CA-17 a CA-19 de autorizacion-rol. Usar fragmentos y dos mesas, verificar códigos, propagación hasta mesa, ausencia de lecturas prohibidas y resultados del personal.
    - [ ] 4.2 GREEN para CA-15, CA-16 y CA-17. Aplicar requerirRol antes de listar por mesa con parámetros, estado y límite. Verificar los tres escenarios y los campos hermanos del pedido.
    
    ## 5. Integración
    
    - [ ] 5.1 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 18 criterios, la suite funcional y los tipos en verde.
    - [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Verificar la batería en verde y el cierre con ✔. Comparar con el estado inicial y señalar validación, permisos y errores para revisión.
    
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:45:- **THEN** data.pedido es null sin errores ni
    ejecución de SQL.
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:81:#### Scenario: CA-11 Lectura por lote
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:84:- **WHEN** se solicitan los productos en solicitudes
    independientes
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:85:- **THEN** cada línea conserva su producto y la
    cantidad de consultas de productos no crece por ítem ni se reutilizan datos entre solicitudes.
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:125:- **THEN** obtiene solo pedidos de esa mesa sin
    errores y se respetan el filtro de estado y el límite solicitado dentro del rango permitido.
    openspec\changes\consulta-pedido\design.md:45:Query.pedido es público. Delegar en `obtenerConItems` de
    `src/services/pedidos.service.ts`, que liga el ID mediante $1 en ambas consultas y corta si falta la cabecera. El JOIN
    solo aporta el nombre del producto. Completar Producto con DataLoader por solicitud y consulta por lote parametrizada,
    sin filtrar activos ni compartir caché con el catálogo público. Evitar una consulta por línea. Mantener los tipos
    generados y TypeScript estricto sin `any`.
    openspec\changes\consulta-pedido\design.md:57:Aplicar `tieneRol` en Pedido.cliente y `requerirRol` en Mesa.pedidos
    antes de listar. Ambos admiten BARISTA, MOZO y ADMIN. Sin permiso, cliente vale null sin error. La lista no anulable
    propaga el error hasta mesa y conserva los campos hermanos del pedido. Reutilizar el contrato de filtrado por mesa,
    estado y límite (50 por defecto, máximo 100). Cubrir alias y fragmentos con los mismos controles. Referencias de
    autorizacion-rol para la consulta • CA-6 a CA-9 y CA-17 a CA-19.
    
    
    ✓ • 1.16s

## Activity

    $ $ErrorActionPreference='Stop'; if((git branch --show-current) -ne 'feat/consulta-pedido'){throw 'Rama incorrecta'}; $s=openspec status --change consulta-pedido --json | ConvertFrom-Json; $p=$s.artifactPaths.proposal.existingOutputPaths[0]; $d=$s.artifactPaths.design.existingOutputPaths[0]; $a=$s.artifactPaths.specs.existingOutputPaths[0]; $t=$s.artifactPaths.tasks.existingOutputPaths[0]; $enc=[Text.UTF8Encoding]::new($false)
        $proposal=[IO.File]::ReadAllText($p)
        $design=[IO.File]::ReadAllText($d)
        $spec=[IO.File]::ReadAllText($a)
        $tasks=[IO.File]::ReadAllText($t)
        $newProposal=$proposal.TrimEnd()+@'
        
        
        ## Dependencias pendientes
        
        - **Gestión de pedidos.** Este cambio controla el acceso a Mesa.pedidos. El futuro cambio de gestión aportará el listado compartido, sus filtros y límites.
        - **Funcionalidad 10.** Este cambio lee productos por lote parametrizado. La implementación de DataLoader, la caché por solicitud y sus pruebas específicas quedan para la funcionalidad 10.
        '@
        $newDesign=$design.Replace('Completar Producto con DataLoader por solicitud y consulta por lote parametrizada, sin filtrar activos ni compartir caché con el catálogo público.', 'Completar Producto con una consulta por lote parametrizada para los identificadores de las líneas, incluidos los productos inactivos. Asociar los resultados por ID y conservar las líneas repetidas.').Replace('Reutilizar el contrato de filtrado por mesa, estado y límite (50 por defecto, máximo 100). ', '').Replace('## Errores', @'
        ### Orden de integración y dependencias pendientes
        
        Antes de conectar Query.pedido, registrar y verificar Pedido.cliente con datos aislados. Desde la primera respuesta pública, comprobar los permisos con y sin sesión para evitar que el resolver por defecto entregue el nombre guardado.
        
        - **CA-5.** Observar solo el SQL que busca el pedido, sus ítems o sus productos. Las consultas independientes de infraestructura quedan fuera de la medición.
        - **CA-11 y funcionalidad 10.** La lectura por lote debe funcionar sin esperar a DataLoader. El cambio de la funcionalidad 10 se ocupará de implementarlo, de la caché por solicitud y de las pruebas específicas de ambos.
        - **CA-17 y gestión de pedidos.** Tras autorizar al personal, delegar la mesa y los argumentos en el listado compartido que aportará el futuro cambio de gestión de pedidos. Ese cambio será responsable de filtrar por mesa y estado y aplicar el límite (50 por defecto, máximo 100). Verificar aquí la delegación con un doble de prueba. La integración real queda pendiente hasta disponer del servicio, sin duplicar el listado ni usar el doble en producción.
        
        ## Errores
        '@)
        $newSpec=$spec.Replace('data.pedido es null sin errores ni ejecución de SQL.', 'data.pedido es null sin errores y no se ejecuta SQL para buscar el pedido, sus ítems ni sus productos. Se excluyen las consultas de infraestructura ajenas al pedido.').Replace('se solicitan los productos en solicitudes independientes','se consultan los productos de cada pedido').Replace('cada línea conserva su producto y la cantidad de consultas de productos no crece por ítem ni se reutilizan datos entre solicitudes.', 'los productos se leen por lote con identificadores parametrizados, sin consultas individuales por ítem. Cada línea conserva el producto correspondiente.').Replace('obtiene solo pedidos de esa mesa sin errores y se respetan el filtro de estado y el límite solicitado dentro del rango permitido.', 'se autoriza a cada rol, se delega la consulta al listado compartido de gestión de pedidos para esa mesa y se devuelven solo sus pedidos sin errores.')
        $middle=@'
        ## 2. Privacidad antes de la consulta pública
        
        - [ ] 2.1 RED para CA-12, CA-13 y CA-14. Incluir en npm test un pedido aislado con y sin nombre, sin conectar aún Query.pedido al servicio. Comprobar el campo con alias sin sesión y con cada rol. Citar CA-6 a CA-9 de autorizacion-rol y registrar cualquier exposición indebida.
        - [ ] 2.2 GREEN para CA-12, CA-13 y CA-14. Registrar Pedido.cliente con tieneRol. Verificar null sin errores para visitantes y CLIENTE y el valor guardado para BARISTA, MOZO y ADMIN. Exigir estos resultados antes de habilitar la lectura pública.
        
        ## 3. Consulta pública y compatibilidad
        
        - [ ] 3.1 RED para CA-4, CA-5, CA-6, CA-8 y CA-18. Probar ausencia, coerción, fallo simulado y REST. Para CA-5 observar únicamente SQL de cabecera, ítems y productos del pedido. Excluir consultas de infraestructura ajenas al pedido. Preparar la comprobación por HTTP de CA-12, CA-13 y CA-14 con un pedido existente.
        - [ ] 3.2 GREEN para CA-4, CA-5, CA-6, CA-8 y CA-18. Conectar Query.pedido con el control de cliente ya registrado, validar antes de obtenerConItems, conservar null ante ausencia y aplicar formatError. Verificar CA-12, CA-13 y CA-14 desde la primera respuesta pública y comprobar REST. Registrar la exposición REST de cliente para revisión del equipo.
        - [ ] 3.3 RED para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Consultar por HTTP, comparar importes tras modificar y desactivar productos y observar los parámetros y el número de lecturas para líneas distintas y repetidas.
        - [ ] 3.4 GREEN para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Mapear estados, mesa y fecha, cargar productos por lote parametrizado incluyendo inactivos y usar importes guardados. Verificar que no haya consultas por ítem y repetir las pruebas de privacidad y REST. Reservar DataLoader, su caché por solicitud y sus pruebas específicas para la funcionalidad 10.
        
        ## 4. Acceso anidado y dependencia de gestión de pedidos
        
        - [ ] 4.1 RED para CA-15, CA-16 y CA-17. Citar CA-17 a CA-19 de autorizacion-rol. Usar fragmentos y un doble del listado compartido. Comprobar códigos, propagación hasta mesa y ausencia de llamadas sin permiso. Verificar la delegación para los tres roles autorizados con dos mesas.
        - [ ] 4.2 GREEN para CA-15, CA-16 y CA-17. Aplicar requerirRol antes de delegar la mesa y los argumentos. Verificar con el doble que solo el personal recibe los pedidos de la mesa y se conservan los campos hermanos. Dejar el listado, filtros y límites a gestión de pedidos.
        - [ ] 4.3 RED para CA-17 cuando esté disponible el listado de gestión de pedidos. Repetir el escenario con el servicio real y verificar la integración pendiente para las dos mesas.
        - [ ] 4.4 GREEN para CA-17 tras disponer de esa dependencia. Conectar el servicio compartido sin duplicar su lógica y comprobar los resultados por mesa y los rechazos de CA-15 y CA-16.
        
        '@
        $newTasks=$tasks.Substring(0,$tasks.IndexOf('## 2.'))+$middle+[Environment]::NewLine+$tasks.Substring($tasks.IndexOf('## 5.'))
        if(($newDesign.Split('§')[0] -eq $design) -or ($newSpec -eq $spec)){throw 'Revisar originales'}
        foreach($pair in @(@($p,$newProposal),@($d,$newDesign),@($a,$newSpec),@($t,$newTasks))){
         [IO.File]::WriteAllText($pair[0],(($pair[1].TrimEnd() -replace "\r?\n", "`n")+"`n"),$enc)
        }
        $ids=(Select-String -Path $a -Pattern '^#### Scenario: CA-(\d+)').Matches | ForEach-Object {$_.Groups[1].Value}
        if(($ids -join ',') -ne (1..18 -join ',')){throw 'CA'}
        $before=($design -split '## Decisiones')[1].Split('#')[0].Trim()
        $after=([IO.File]::ReadAllText($d) -split '## Decisiones')[1].Split('#')[0].Trim()
        if($before -cne $after){throw 'Decisiones'}
        "CA $($ids.Count), decisiones idénticas, tareas abiertas $((Select-String -Path $t -SimpleMatch '- [ ]').Count), marcadas $((Select-String -Path $t -SimpleMatch '- [x]').Count)"
        Get-Content -Encoding UTF8 $t | Select-String '^## '
        git status -suall
        openspec validate consulta-pedido --strict
        exit $LASTEXITCODE
    CA 18, decisiones idénticas, tareas abiertas 13, marcadas 0
    
    ## 1. Preparación
    ## 2. Privacidad antes de la consulta pública
    ## 3. Consulta pública y compatibilidad
    ## 4. Acceso anidado y dependencia de gestión de pedidos
    ## 5. Integración
    ?? openspec/changes/consulta-pedido/.openspec.yaml
    ?? openspec/changes/consulta-pedido/design.md
    ?? openspec/changes/consulta-pedido/proposal.md
    ?? openspec/changes/consulta-pedido/specs/consulta-pedido/spec.md
    ?? openspec/changes/consulta-pedido/tasks.md
    Change 'consulta-pedido' is valid
    ✓ • 2.10s

## Assistant

Actualicé los cuatro artefactos de `consulta-pedido` en la rama `feat/consulta-pedido`.

## Resumen de modificaciones

| Ajuste | Resultado |
|---|---|
| CA-5 | Exige ausencia de SQL relacionado con el pedido. Excluye consultas independientes de infraestructura. |
| CA-11 | Conserva la lectura por lote parametrizado y evita consultas por ítem. |
| CA-17 | Conserva la autorización por roles y delega el listado a gestión de pedidos. |
| Privacidad | `Pedido.cliente` debe estar protegido antes de exponer públicamente la consulta. |

Quedaron documentadas explícitamente las dos dependencias pendientes.

- **Funcionalidad 10:** implementación de DataLoader, caché por solicitud y pruebas específicas.
- **Gestión de pedidos:** listado compartido, filtros, límites e integración definitiva de `Mesa.pedidos`.

## Nuevo orden de tareas

| Grupo | Alcance | Criterios |
|---|---|---|
| 1 | Preparación y verificación inicial | — |
| 2 | Privacidad antes de la consulta pública | CA-12 a CA-14 |
| 3 | Consulta pública, identificadores, detalle histórico y compatibilidad REST | CA-1 a CA-11 y CA-18 |
| 4 | Autorización anidada e integración con gestión de pedidos | CA-15 a CA-17 |
| 5 | Verificación integral | Los 18 criterios |

Se mantienen los ciclos **RED → GREEN**.

## Validación

```text
openspec validate consulta-pedido --strict
Change 'consulta-pedido' is valid
```

| Verificación | Resultado |
|---|---|
| Validación estricta | ✅ Correcta |
| Criterios conservados | ✅ 18/18 |
| Decisiones originales intactas | ✅ 4/4 |
| Tareas pendientes | 13/13 |
| Tareas marcadas | 0 |

Únicamente modifiqué [proposal.md](openspec/changes/consulta-pedido/proposal.md), [design.md](openspec/changes/consulta-pedido/design.md), [spec.md](openspec/changes/consulta-pedido/specs/consulta-pedido/spec.md) y [tasks.md](openspec/changes/consulta-pedido/tasks.md).

No implementé código, escribí tests ni hice commits.

**Estado: listo para revisión manual previa al PR.**

## User

Creá el change gestion-pedidos en la rama feat/gestion-pedidos (TP final Cafetería Origen, GraphQL), utilizando openspec-propose.

Leé AGENTS.md, decisiones.md, openspec/config.yaml y src/graphql/schema.graphql antes de hacer nada. Revisá el servicio de pedidos, los tests existentes y los changes autorizacion-rol y consulta-pedido.

Alcance: funcionalidad 6 de la consigna.

pedidos: listado con filtros por mesa y estado, respetando los límites definidos.

Restringir el listado a BARISTA, MOZO y ADMIN.

cambiarEstadoPedido: restringido a BARISTA y ADMIN.

Transiciones válidas: PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO.

Permitir CANCELADO únicamente desde PENDIENTE.

Rechazar transiciones inválidas con BAD_USER_INPUT.

Reutilizar un servicio de listado compartido con Mesa.pedidos, respetando la dependencia documentada en consulta-pedido.

Utilizar consultas SQL parametrizadas.

Preservar transitoriamente el contrato REST.

Generá proposal.md, design.md, spec.md y tasks.md. Incluí el fragmento SDL, los casos de error, los criterios CA-N y las tareas organizadas en ciclos RED → GREEN.

Reservá DataLoader y sus pruebas específicas para la funcionalidad 10.

Si encontrás decisiones pendientes o contradicciones, consultame antes de resolverlas.

Validá con openspec validate gestion-pedidos --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no instales dependencias, no modifiques otros changes ni hagas commits.

## Assistant

Voy a releer los cuatro archivos obligatorios y después usaré `openspec-propose` para revisar la rama, el servicio, las pruebas y los dos cambios relacionados. Te consultaré cualquier decisión pendiente antes de crear el cambio.

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/config.yaml,src/graphql/schema.graphql
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 AGENTS.md,decisiones.md,openspec/config.yaml,src/graphql/schema.graphql | Select-String 'pedido|mesa|limit|estado|rol|error|SQL|CA-|test|spec|^#|^\| (3[89]|[4-9]\d) '
    
    # AGENTS.md
    ## Proyecto
    ## Antes de empezar
    - El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.
    ## Stack
    ## Comandos
    - `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
    - `docker compose exec app npm run test:seguridad`: batería de seguridad.
    ## Flujo obligatorio (SDD → TDD)
    1. La especificación está en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No
    implementar sin spec aprobada.
    2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con
    BAD_USER_INPUT`.
    3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y
    `refactor:` si hace falta.
    ## Reglas de código
    - Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lógica de negocio no va en los resolvers.
    - Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`,
    `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en
    castellano.
    - SQL siempre parametrizado. Nunca concatenar valores del usuario.
    - El control de rol va en cada resolver sensible, no solo en la query raíz ni en el front.
    - Nunca mostrar stack traces ni SQL al cliente.
    ## Reglas para el agente
    - Nunca modificar un test para que pase. Si un test está mal, corregir primero la spec, en un commit propio.
    - Correr `npm test` antes de dar una tarea por terminada.
    - Si una tarea toca validación, permisos o errores, indicarlo en el resumen para revisión.
    ## Alcance
    # Decisiones de diseño: API GraphQL de Cafetería Origen
    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna
    `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    | 5 | `rol` fuera de `ActualizarUsuarioInput` | El rol solo se cambia con `cambiarRol`. | Es la única vía de escalada
    de privilegios (falla 19). |
    | 7 | `cambiarRol` y `actualizarUsuario` | Conviven. El resolver de `actualizarUsuario` descarta el campo `rol`. | La
    consigna nombra `cambiarRol`. |
    | 8 | `probarConexion` | Devuelve `ResultadoPing` (`comando`, `salida`, `error`) en lugar de `Boolean!`. | Permite que
    el panel siga mostrando la salida. Es un desvío de la consigna pero esta justificado. |
    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y
    `Mesa.pedidos`. | Falla 28. |
    | 10 | Filtro por fecha en reportes | `desde` y `hasta` filtran por `pedidos.creado_en`. | La columna existe
    (`TIMESTAMPTZ`). |
    | 11 | Valores de `TipoProducto` | `EXPRESO` se mapea a `espresso`, `FILTRADO` a `filtrado` y `PASTELERIA` a
    `pasteleria`. | Valores guardados en `01-esquema.sql` y `catalogo.ts`. |
    | 12 | Mesas | No hay tabla de mesas. `Mesa` tiene `numero: Int!` y `pedidos`, sin `id`. `mesaId` se guarda como
    texto. | `pedidos.mesa` es de tipo `TEXT`. |
    | 13 | Control de rol en reportes | Todos los reportes exigen rol ADMIN. | La ruta no tiene middleware. Es una
    corrección nueva. |
    | 14 | Estados de pedido | Se mapean en el resolver: PENDIENTE a `abierto`, EN_PREPARACION a `preparando`, LISTO a
    `listo`, ENTREGADO a `entregado` y CANCELADO a `cancelado`. Las transiciones válidas se controlan en el service. Se
    agrega "cancelado" al front. | La base y el front usan minúsculas en español. |
    | 18 | Mesas válidas | Número entero entre 1 y 20, como constante. Si está fuera de rango, `BAD_USER_INPUT`. | No hay
    tabla de mesas. |
    | 23 | Mesa y cliente opcionales en `crearPedido` | `mesaId` y `cliente` son opcionales. Sin mesa, el pedido es para
    retirar. | Lo pide la consigna y su ejemplo. El service actual exige ambos, así que requiere cambios. |
    | 26 | Cambio del propio rol | Nadie puede cambiarse su propio rol. El control va en el resolver de `cambiarRol`. | Lo
    pide la consigna. El REST solo verifica que quien llama sea admin. |
    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol,
    `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado
    (falla 30). |
    | 29 | Cambio de contraseña propia | `cambiarMiContrasena` lo puede usar cualquier rol con sesión, y cada uno cambia
    solo la suya. | Diferencia con el REST, donde estaba dentro del router de admin. Se anota en el README. |
    | 30 | Mensajes de error | Mensajes fijos en castellano por código, sin datos de la entrada. | Evita reflejar
    contenido del cliente (VUL-06) y describir el esquema. |
    | 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y
    todo error sin código esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no
    está en la lista de códigos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de
    `actualizarUsuario`. |
    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL
    responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec.
    30), no el resolver. Cuando el panel use el `login` de GraphQL, va a mostrar ese texto ("No pudimos iniciar sesión:
    Necesitás iniciar sesión."). Mientras use `/api/auth/login`, sigue mostrando "Usuario o contraseña incorrectos.". |
    Cumple la dec. 16: mismo código y mismo mensaje para todos los casos, sin enumeración de usuarios (falla 17). Usar un
    mensaje distinto para el login contradiría la dec. 30. |
    | 34 | `BAD_REQUEST` de Apollo | `formatError` convierte `BAD_REQUEST` en `BAD_USER_INPUT` con "Los datos enviados no
    son válidos.", igual que `GRAPHQL_VALIDATION_FAILED`. Cubre el rechazo de `csrfPrevention` (falla 8) y las mutaciones
    enviadas por GET. El código HTTP (400 o 405) no cambia. Se implementa en el change `servidor-graphql`. | `BAD_REQUEST`
    no está en la lista de códigos de AGENTS.md y es un error esperado, así que no puede quedar como
    `INTERNAL_SERVER_ERROR` (dec. 31). Su mensaje en inglés describe cómo saltear la protección. Verificado con un
    experimento con `@apollo/server` 4.13.0 en Node 26: el rechazo por CSRF responde `BAD_REQUEST` y pasa por
    `formatError`. Hay que volver a probarlo en Node 22 al implementar `servidor-graphql`. |
    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos
    (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el
    REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400).
    Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    | 37 | Versión de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los
    avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo académico
    que corre en Docker local, sin exposición pública. Migrar a 5.x requiere cambiar la integración con Express
    (`@as-integrations/express4`) y revisar los tests y la verificación de CSRF (dec. 34), con 8 días de margen.
    `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los
    resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo
    usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |
    ## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)
    - El panel de administración conserva sus funciones. Las operaciones que no están en la consigna exigen rol ADMIN.
    - `reportes` no tenía control de rol en el TP4. Ahora lo tiene: es una corrección nueva.
    - Las colecciones tienen `limit` con máximo 100 (falla 28).
    - Los estados de pedido se traducen entre la base (en minúsculas y español) y el enum de GraphQL.
    schema: spec-driven
      Resolvers delgados: validan, controlan el rol y llaman a services/ existentes.
      Errores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,
      FORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.
      SQL siempre parametrizado.
      Criterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...
      specs:
        - 'Cada requisito tiene al menos un escenario con el encabezado "#### Scenario: CA-N ...".'
        - Los errores esperados indican su extensions.code.
        - Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N.
          - Correr npm test antes de tildar una tarea.
          - No modificar tests para que pasen. Si un test está mal, corregir primero la spec.
    # Las decisiones de diseño que justifican cada parte están en decisiones.md.
    # ---------- Enums ----------
    enum EstadoPedido {
    enum Rol {
    # ---------- Catálogo ----------
    # ---------- Pedidos y mesas ----------
    type ItemPedido {
    type Mesa {
      pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    type Pedido {
      mesa: Mesa                      # null = para retirar en la barra
      estado: EstadoPedido!
      items: [ItemPedido!]!
    # ---------- Reseñas y usuarios ----------
      rol: Rol!
    # ---------- Reportes (ADMIN) ----------
      pedidos: Int!
    # ---------- Diagnóstico (ADMIN) ----------
      error: String
    # ---------- Inputs ----------
    input ItemPedidoInput {
    input NuevoPedidoInput {
      mesaId: Int                     # entero entre 1 y 20. Opcional: sin mesa, es para retirar.
      items: [ItemPedidoInput!]!      # entre 1 y 20 ítems
      # El rol NO va acá. Se cambia en cambiarRol.
    # ---------- Queries ----------
      productos(filtro: FiltroProductos, limit: Int = 50): [Producto!]!
      pedido(id: ID!): Pedido                           # consultable sin login
      resenas(limit: Int = 50): [Resena!]!
      pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    # ---------- Mutations ----------
      # Pedidos
      crearPedido(input: NuevoPedidoInput!): Pedido!
      cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!   # BARISTA, ADMIN
      cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!     # nadie puede cambiarse su propio rol
    
    
    ✓ • 199ms

## Activity

    $ git status -sb; git branch --list; (openspec list --json | ConvertFrom-Json) | Select-Object root,@{n='names';e={$_.changes.name -join ','}} | Format-List; openspec instructions create --json; openspec list --specs; Get-Content -Encoding UTF8 src/services/pedidos.service.ts | Select-Object -Skip 179; Get-Content -Encoding UTF8 tests/pedidos.test.ts,src/routes/pedidos.routes.ts | Select-String 'estado|listo|preparando|abierto|mesa:'; rg 'Scenario:.*(pedidos|EstadoPedido)|gestión de pedidos|limit.*null' openspec/changes/autorizacion-rol openspec/changes/consulta-pedido openspec/changes/catalogo-productos
    ## feat/gestion-pedidos
      dev
      feat/catalogo-productos
      feat/catalogo-productos-impl
      feat/consulta-pedido
      feat/crear-pedido
    * feat/gestion-pedidos
      master
      tp-final-graphql
    
    
    root  : @{path=C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4; source=nearest}
    names : frontend-catalogo,consulta-pedido,crear-pedido,cliente-graphql,catalogo-productos,sesion,servidor-graphql,autor
            izacion-rol
    
    
    
    {
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.\n",
      "root": {
        "path": "C:\\Users\\alefa\\OneDrive\\Documentos\\.UTN TUP\\Programación IV\\cafeteria-origen-tp4",
        "source": "nearest"
      }
    }
    No specs found.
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
    
          mesa: '3',
        assert.equal(res.body.estado, 'abierto');
          mesa: '1',
          mesa: '7',
      test('el estado de un pedido se puede actualizar', async () => {
          mesa: '2',
        const res = await patchConToken(agente(), `/api/pedidos/${creado.body.id}/estado`, {
          estado: 'preparando',
        assert.equal(res.body.estado, 'preparando');
    /** PATCH /api/pedidos/:id/estado */
    router.patch('/:id/estado', async (req, res, next) => {
        const { estado } = req.body || {};
        // FALLA: no se valida el valor de `estado` (cualquier texto se acepta)
        const pedido = await pedidos.cambiarEstado(id, estado);
    openspec/changes/consulta-pedido\tasks.md:## 4. Acceso anidado y dependencia de gestión de pedidos
    openspec/changes/consulta-pedido\tasks.md:- [ ] 4.2 GREEN para CA-15, CA-16 y CA-17. Aplicar requerirRol antes de delegar la mesa y los argumentos. Verificar con el doble que solo el personal recibe los pedidos de la mesa y se conservan los campos hermanos. Dejar el listado, filtros y límites a gestión de pedidos.
    openspec/changes/consulta-pedido\tasks.md:- [ ] 4.3 RED para CA-17 cuando esté disponible el listado de gestión de pedidos. Repetir el escenario con el servicio real y verificar la integración pendiente para las dos mesas.
    openspec/changes/consulta-pedido\design.md:- **CA-17 y gestión de pedidos.** Tras autorizar al personal, delegar la mesa y los argumentos en el listado compartido que aportará el futuro cambio de gestión de pedidos. Ese cambio será responsable de filtrar por mesa y estado y aplicar el límite (50 por defecto, máximo 100). Verificar aquí la delegación con un doble de prueba. La integración real queda pendiente hasta disponer del servicio, sin duplicar el listado ni usar el doble en producción.
    openspec/changes/catalogo-productos\specs\catalogo-productos\spec.md:- **WHEN** se envía limit explícitamente null
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-1 rechaza pedidos sin sesión con UNAUTHENTICATED
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-2 rechaza pedidos con rol CLIENTE con FORBIDDEN
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-3 devuelve pedidos a un usuario con rol BARISTA
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-4 devuelve pedidos a un usuario con rol MOZO
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-5 devuelve lista vacía cuando no hay pedidos
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-14 rechaza cambiarEstadoPedido sin sesión con UNAUTHENTICATED
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-15 rechaza cambiarEstadoPedido con rol MOZO con FORBIDDEN
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-16 cambiarEstadoPedido con rol BARISTA
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-17 rechaza Mesa.pedidos sin sesión con UNAUTHENTICATED
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-18 rechaza Mesa.pedidos con rol CLIENTE con FORBIDDEN
    openspec/changes/autorizacion-rol\specs\autorizacion\spec.md:#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    openspec/changes/consulta-pedido\specs\consulta-pedido\spec.md:- **THEN** se autoriza a cada rol, se delega la consulta al listado compartido de gestión de pedidos para esa mesa y se devuelven solo sus pedidos sin errores.
    
    
    ✓ • 2.97s

## Activity

    $ Get-Content -Encoding UTF8 openspec/changes/autorizacion-rol/specs/autorizacion/spec.md | Select-Object -Skip 108 -First 22; rg -n 'limit|100' openspec/changes/catalogo-productos/design.md; rg 'estado|mesa' docker/initdb/01-esquema.sql; rg 'pedidos|cambiarEstado' tests/autorizacion.test.ts | Select-Object -First 8
    
    #### Scenario: CA-14 rechaza cambiarEstadoPedido sin sesión con UNAUTHENTICATED
    - **GIVEN** un visitante sin sesión
    - **AND** existe un pedido en estado PENDIENTE
    - **WHEN** ejecuta `cambiarEstadoPedido` sobre ese pedido con estado EN_PREPARACION
    - **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED`
    - **AND** el pedido sigue en estado PENDIENTE
    
    #### Scenario: CA-15 rechaza cambiarEstadoPedido con rol MOZO con FORBIDDEN
    - **GIVEN** un usuario con sesión y rol MOZO
    - **AND** existe un pedido en estado PENDIENTE
    - **WHEN** ejecuta `cambiarEstadoPedido` sobre ese pedido con estado EN_PREPARACION
    - **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN`
    - **AND** el pedido sigue en estado PENDIENTE
    
    #### Scenario: CA-16 cambiarEstadoPedido con rol BARISTA
    - **GIVEN** un usuario con sesión y rol BARISTA
    - **AND** existe un pedido en estado PENDIENTE
    - **WHEN** ejecuta `cambiarEstadoPedido` sobre ese pedido con estado EN_PREPARACION
    - **THEN** la respuesta no tiene errores
    - **AND** el pedido queda en estado EN_PREPARACION
    
    15:Aceptar enteros de 1 a 100 inclusive. Aplicar 50 tanto por omisión como ante `null` explícito, que GraphQL distingue de la omisión. Validar antes de llamar al servicio. Rechazar 0, negativos y valores superiores a 100 con `extensions.code = BAD_USER_INPUT` y el mensaje fijo «Los datos enviados no son válidos.» (decisiones 9, 30 y 31). Recortar el valor ocultaría errores del cliente.
    25:Extender `listar` con precioMax y límite opcionales. Usar fragmentos SQL fijos y parámetros posicionales para todos los valores, incluido LIMIT. Aplicar `COALESCE(gramos, 0) * precio_por_gramo + precio_base <= precioMax` con el máximo como parámetro, incluso si vale cero (decisión 19). Ordenar por tipo, variedad NULLS FIRST e id antes de limitar. Esto evita traer filas de más o descartar coincidencias al recortar en memoria. REST conserva su listado sin límite implícito.
    34:- El catálogo inicial oculta errores de límite → usar más de 100 activos en datos aislados y restaurarlos al terminar.
        mesa      TEXT,
        estado    TEXT NOT NULL DEFAULT 'abierto',
    CREATE INDEX IF NOT EXISTS idx_pedidos_mesa ON pedidos(mesa);
    test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza UNAUTHENTICATED sin sesión', () => {
    test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE', () => {
    test('Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol devuelve el usuario con MOZO', () => {
    test('Requisito Cambio de estado de pedidos restringido a BARISTA y ADMIN: requerirRol lanza FORBIDDEN con MOZO', () => {
    test('Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE', () => {
    ✓ • 128ms

## Assistant

Para pedidos y Mesa.pedidos, ¿confirmás el criterio del catálogo y el orden actual del servicio?
- Sí. Omitir filtros nulos, limit omitido o null = 50, aceptar 1 a 100, BAD_USER_INPUT fuera de rango y ordenar por ID descendente antes de limitar.
- Usar ese criterio pero rechazar limit explícitamente null con BAD_USER_INPUT.

cambiarEstadoPedido devuelve Pedido! y no puede devolver null sin error como la consulta pública. ¿Qué códigos usamos para el ID?
- BAD_USER_INPUT si no es decimal entre 1 y 2147483647, NOT_FOUND si es válido pero inexistente.
- BAD_USER_INPUT en ambos casos.

El PATCH REST actual permite cualquier estado sin validar la transición ni el rol. ¿Cómo conciliamos ese comportamiento con la migración?
- Preservar GET y PATCH REST transitoriamente, aplicar las restricciones en GraphQL y documentar el riesgo de que REST las eluda.
- Aplicar las transiciones también al PATCH REST y documentar el cambio de contrato.

REST puede haber guardado estados que no existen en el enum. ¿Qué hacemos si GraphQL encuentra uno?
- Lectura con INTERNAL_SERVER_ERROR saneado por dato inconsistente y transición rechazada con BAD_USER_INPUT sin modificarlo.
- Dejar la política de datos inconsistentes pendiente de revisión del equipo.

## Assistant

La rama `feat/gestion-pedidos` ya está activa. Confirmé que `consulta-pedido` delega el listado compartido a este cambio. También encontré que el PATCH REST acepta texto libre como estado. Te dejé cuatro consultas sobre ese riesgo y los casos que el SDL no define.

## Assistant

Quedan cuatro decisiones para confirmar antes de crear `gestion-pedidos` en `feat/gestion-pedidos`. Te propongo estos criterios, que también están en el cuestionario.

- **Listado.** Omitir filtros nulos, usar 50 si `limit` se omite o es `null`, aceptar de 1 a 100 y rechazar el resto con `BAD_USER_INPUT`. Ordenar por ID descendente antes de limitar.
- **ID de la mutación.** Usar `BAD_USER_INPUT` para identificadores inválidos y `NOT_FOUND` para pedidos inexistentes.
- **Compatibilidad REST.** Conservar temporalmente GET y PATCH. Documentar que el PATCH actual permite eludir los controles de rol y transición de GraphQL.
- **Estados desconocidos guardados por REST.** Devolver `INTERNAL_SERVER_ERROR` sin detalles internos al leerlos y rechazar cualquier transición con `BAD_USER_INPUT` sin modificar el pedido.

Todavía no creé archivos ni ejecuté la validación estricta.

## User

Apruebo las cuatro propuestas.

- Omitir filtros nulos. Limit omitido o null = 50, rango de 1 a 100 y BAD_USER_INPUT fuera de rango. Ordenar por ID descendente antes de limitar.
- BAD_USER_INPUT para IDs inválidos y NOT_FOUND para pedidos inexistentes en cambiarEstadoPedido.
- Preservar transitoriamente GET y PATCH REST, documentando el riesgo de elusión de permisos y transiciones.
- INTERNAL_SERVER_ERROR saneado al leer estados desconocidos y BAD_USER_INPUT al intentar modificarlos, sin alterar el pedido.

Contemplá también la atomicidad de las transiciones ante solicitudes concurrentes e incorporá un criterio de aceptación y su tarea correspondiente.

Documentá las decisiones en design.md para su revisión en el PR.

Continuá con la creación del change gestion-pedidos.

Validá con openspec validate gestion-pedidos --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no modifiques decisiones.md ni hagas commits.

## Assistant

Voy a crear `gestion-pedidos` con las cuatro decisiones aprobadas. Para verificar la atomicidad, incluiré dos solicitudes simultáneas que intentan preparar y cancelar el mismo pedido pendiente. Solo una podrá guardar el cambio.

## Activity

    $ $c='openspec/changes/gestion-pedidos'; function Show-PlanningStatus { $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $s.changeRoot; $s.applyRequires; $s.artifacts | Format-Table id,status,requires; $s.artifactPaths.psobject.Properties.Value.resolvedOutputPath }; function Show-PlanningGuide($name){$i=openspec instructions $name --change gestion-pedidos --json | ConvertFrom-Json; $i.template -split "`n" | Where-Object {$_ -match '^#'}; $i.rules; $i.instruction.Substring(0,[Math]::Min(620,$i.instruction.Length))}; git status -sb; if((git branch --show-current) -ne 'feat/gestion-pedidos'){throw 'Rama incorrecta'}; openspec new change gestion-pedidos; if($LASTEXITCODE -eq 0){Show-PlanningStatus; Show-PlanningGuide proposal}
    ## feat/gestion-pedidos
    - Creating change 'gestion-pedidos' with schema 'spec-driven'...
    Created change 'gestion-pedidos' at openspec\changes\gestion-pedidos/
    Schema: spec-driven
    Next: openspec status --change gestion-pedidos
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos
    tasks
    
    id       status  requires
    --       ------  --------
    proposal ready   {}
    specs    blocked {proposal}
    design   blocked {proposal}
    tasks    blocked {specs, design}
    
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\proposal.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\specs\**\*.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\design.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\tasks.md
    # Proposal
    ## Why
    ## What Changes
    ## Capabilities
    ### New Capabilities
    ### Modified Capabilities
    ## Impact
    Create the proposal document that establishes WHY this change is needed.
    
    Sections:
    - **Why**: 1-2 sentences on the problem or opportunity. What problem does this solve? Why now?
    - **What Changes**: Bullet list of changes. Be specific about new capabilities, modifications, or removals. Mark breaking changes with **BREAKING**.
    - **Capabilities**: Identify which specs will be created or modified:
      - **New Capabilities**: List capabilities being introduced. Each becomes a new `specs/<capability-path>/spec.md`. Name each capability for a durable system behavior (for example, `user-auth`), not the work in this change
    ✓ • 2.99s

## Activity

    $ $c='openspec/changes/gestion-pedidos'; function Show-PlanningStatus { $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $s.changeRoot; $s.applyRequires; $s.artifacts | Format-Table id,status,requires; $s.artifactPaths.psobject.Properties.Value.resolvedOutputPath }; function Show-PlanningGuide($name){$i=openspec instructions $name --change gestion-pedidos --json | ConvertFrom-Json; $i.template -split "`n" | Where-Object {$_ -match '^#'}; $i.rules; $i.instruction.Substring(0,[Math]::Min(620,$i.instruction.Length))}; $ErrorActionPreference='Stop'; $p=Join-Path $c 'proposal.md'; if(Test-Path $p){throw 'Ya existe'};  [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Gestión de pedidos
        
        ## Why
        
        La funcionalidad 6 permite al personal consultar la cola de pedidos y actualizar su estado. El listado de cada mesa necesita los mismos filtros y límites que la consulta general, y dos acciones incompatibles sobre un pedido deben resolverse sin perder actualizaciones.
        
        ## What Changes
        
        - Compartir el listado parametrizado entre Query.pedidos y Mesa.pedidos, con autorización independiente para BARISTA, MOZO y ADMIN.
        - Habilitar cambiarEstadoPedido para BARISTA y ADMIN con validación de entradas y transiciones atómicas en el servicio.
        - Conservar GET y PATCH REST durante la migración y registrar el riesgo de elusión de permisos y transiciones.
        
        ## Capabilities
        
        ### New Capabilities
        
        - `gestion-pedidos`: listado del personal y control del ciclo de vida de los pedidos.
        
        ### Modified Capabilities
        
        Ninguna.
        
        ## Impact
        
        La implementación futura afecta a los resolvers, al servicio de pedidos y a las pruebas de integración. Completa el listado que necesita consulta-pedido y reutiliza autorizacion-rol. Conserva el SDL, la base y el front. DataLoader, su caché y sus pruebas quedan para la funcionalidad 10.
        '@ + [Environment]::NewLine,[Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-PlanningStatus; Get-Content -Encoding UTF8 $p; Show-PlanningGuide design; Show-PlanningGuide specs
    
    Name        Length
    ----        ------
    proposal.md   1154
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos
    tasks
    
    
    
    id       status  requires
    --       ------  --------
    proposal done    {}
    specs    ready   {proposal}
    design   ready   {proposal}
    tasks    blocked {specs, design}
    
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\proposal.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\specs\**\*.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\design.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\tasks.md
    # Gestión de pedidos
    
    ## Why
    
    La funcionalidad 6 permite al personal consultar la cola de pedidos y actualizar su estado. El listado de cada mesa necesita los mismos filtros y límites que la consulta general, y dos acciones incompatibles sobre un pedido deben resolverse sin perder actualizaciones.
    
    ## What Changes
    
    - Compartir el listado parametrizado entre Query.pedidos y Mesa.pedidos, con autorización independiente para BARISTA, MOZO y ADMIN.
    - Habilitar cambiarEstadoPedido para BARISTA y ADMIN con validación de entradas y transiciones atómicas en el servicio.
    - Conservar GET y PATCH REST durante la migración y registrar el riesgo de elusión de permisos y transiciones.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `gestion-pedidos`: listado del personal y control del ciclo de vida de los pedidos.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura afecta a los resolvers, al servicio de pedidos y a las pruebas de integración. Completa el listado que necesita consulta-pedido y reutiliza autorizacion-rol. Conserva el SDL, la base y el front. DataLoader, su caché y sus pruebas quedan para la funcionalidad 10.
    # Design
    ## Context
    ## Goals / Non-Goals
    ## Decisions
    ## Risks / Trade-offs
    Create the design document that explains HOW to implement the change.
    
    When to include design.md (create only if any apply):
    - Cross-cutting change (multiple services/modules) or new architectural pattern
    - New external dependency or significant data model changes
    - Security, performance, or migration complexity
    - Ambiguity that benefits from technical decisions before coding
    
    Sections:
    - **Context**: Only the current state and constraints needed to explain the approach. Reference the proposal for motivation instead of restating it (e.g., "See proposal.md - Why").
    - **Goals / Non-Goals**: What this design achieve
    # Spec Delta
    ## Purpose
    ## ADDED Requirements
    ### Requirement: <!-- requirement name -->
    #### Scenario: <!-- scenario name -->
    Cada requisito tiene al menos un escenario con el encabezado "#### Scenario: CA-N ...".
    Los escenarios usan GIVEN, WHEN y THEN.
    Los errores esperados indican su extensions.code.
    Create specification files that define WHAT the system should do.
    
    A spec is a behavior contract, not an implementation plan.
    
    Good spec content:
    - Observable behavior users or downstream systems rely on
    - Inputs, outputs, and error conditions
    - External constraints (security, privacy, reliability, compatibility)
    - Scenarios that can be tested or explicitly validated
    
    Avoid in specs:
    - Internal class/function names
    - Library or framework choices
    - Step-by-step implementation details
    - Detailed execution plans (those belong in design.md or tasks.md)
    
    Quick test: if the implementation can change without changing ex
    ✓ • 2.86s

## Assistant

Creé `proposal.md`. En el diseño voy a separar la transición atómica de GraphQL del PATCH REST heredado, que seguirá aceptando cambios sin esas restricciones durante la migración.

## Activity

    $ $c='openspec/changes/gestion-pedidos'; function Show-PlanningStatus { $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $s.changeRoot; $s.applyRequires; $s.artifacts | Format-Table id,status,requires; $s.artifactPaths.psobject.Properties.Value.resolvedOutputPath }; function Show-PlanningGuide($name){$i=openspec instructions $name --change gestion-pedidos --json | ConvertFrom-Json; $i.template -split "`n" | Where-Object {$_ -match '^#'}; $i.rules; $i.instruction.Substring(0,[Math]::Min(620,$i.instruction.Length))}; $ErrorActionPreference='Stop'; $p=Join-Path $c 'design.md'; if(Test-Path $p){throw 'Ya existe'};  [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Diseño de gestión de pedidos
        
        ## Contexto y alcance
        
        En `src/services/pedidos.service.ts`, listar ya parametriza la mesa y ordena por ID descendente. cambiarEstado actualiza por ID sin comprobar el estado anterior. Las pruebas REST cubren el paso de abierto a preparando. Las de autorizacion-rol prueban auxiliares y requieren cobertura de los resolvers reales.
        
        Fragmento del SDL vigente, con las demás operaciones omitidas.
        
        ```graphql
        enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
        type Query {
          pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 50): [Pedido!]!
        }
        type Mesa {
          numero: Int!
          pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
        }
        type Mutation {
          cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!
        }
        type Pedido {
          id: ID!
          mesa: Mesa
          cliente: String
          estado: EstadoPedido!
          items: [ItemPedido!]!
          total: Int!
          creadoEn: String!
        }
        ```
        
        El cambio cubre la funcionalidad 6. Mantener el SDL, la creación y la consulta pública. Usar tipos generados y TypeScript estricto sin `any`. DataLoader, la caché por solicitud y sus pruebas específicas corresponden a la funcionalidad 10.
        
        ## Cuatro decisiones aprobadas para revisar en el PR
        
        1. **Listado.** Omitir filtros nulos. Normalizar limit omitido o null a 50. Aceptar 1 a 100 inclusive y rechazar los demás valores con BAD_USER_INPUT. Aplicar los filtros antes de ordenar por ID descendente y limitar.
        2. **ID de la mutación.** Tras la coerción de ID!, aceptar solo dígitos decimales con valor entre 1 y 2147483647 (SERIAL). Rechazar el resto con BAD_USER_INPUT. Un identificador válido ausente produce NOT_FOUND porque la mutación devuelve Pedido! y no puede expresar ausencia mediante null sin error.
        3. **REST transitorio.** Conservar GET y PATCH con sus formas de respuesta, estados HTTP y comportamiento actual. Mantener el listado REST sin límite implícito. El equipo debe revisar el riesgo de elusión descrito abajo.
        4. **Estado persistido desconocido.** Al leer un valor ajeno al enum, informar INTERNAL_SERVER_ERROR saneado. Al intentar modificar esa fila, devolver BAD_USER_INPUT sin alterarla. Un enum inválido enviado por el cliente falla durante la validación o coerción con BAD_USER_INPUT.
        
        ## Permisos y listado compartido
        
        Después de la validación de GraphQL, ejecutar requerirRol en cada resolver antes de leer o escribir pedidos. Query.pedidos y Mesa.pedidos admiten BARISTA, MOZO y ADMIN. Mutation.cambiarEstadoPedido admite BARISTA y ADMIN. Conservar el control propio de Pedido.cliente mediante tieneRol. Verificar autorizacion-rol CA-1 a CA-5 y CA-14 a CA-19, también con alias y fragmentos.
        
        Usar una única operación de listado en el servicio para ambos campos GraphQL. Query.pedidos acepta mesaId entre 1 y 20. Mesa.pedidos siempre toma numero del padre, incluso si los argumentos opcionales son null. Convertir el número a texto para pedidos.mesa. Sin filtro de mesa incluir retiros. Combinar mesa y estado con AND, usar fragmentos SQL fijos y ligar todos los valores, incluido LIMIT. Sin coincidencias devolver [].
        
        Conectar el listado real previsto en consulta-pedido CA-17 y tareas 4.3 y 4.4. Reutilizar el adaptador de Pedido, la lectura por lote para ítems y productos y los importes históricos. Evitar consultas individuales por pedido o línea. Mantener el filtro de activos fuera de las compras históricas.
        
        ## Transiciones y atomicidad
        
        El resolver valida los argumentos con Zod después de comprobar el rol y traduce entre el enum y el texto de la base según la decisión 14. El servicio admite exclusivamente estas aristas.
        
        | Estado actual | Base | Destinos permitidos |
        |---|---|---|
        | PENDIENTE | abierto | EN_PREPARACION, CANCELADO |
        | EN_PREPARACION | preparando | LISTO |
        | LISTO | listo | ENTREGADO |
        | ENTREGADO | entregado | Ninguno |
        | CANCELADO | cancelado | Ninguno |
        
        Usar una operación de servicio para GraphQL con una transacción en una sola conexión de PostgreSQL. Leer por ID parametrizado con SELECT FOR UPDATE. Tras adquirir el bloqueo, comprobar existencia y validar la transición contra el estado vigente. Actualizar solo estado con parámetros y obtener la fila mediante RETURNING. Confirmar antes de responder, revertir ante rechazo o fallo y liberar siempre la conexión. Evitar validar sobre una lectura previa al bloqueo, que permitiría sobrescribir una transición concurrente.
        
        Para CA-24, sincronizar dos solicitudes GraphQL independientes con conexiones distintas sobre la misma fila pendiente. Una pide preparar y otra cancelar. La segunda en obtener el bloqueo debe evaluar el estado que dejó la primera. Ninguno de los dos destinos permite pasar al otro. Verificar un único éxito y el estado persistido sin depender de qué solicitud gane. La garantía abarca las transiciones de GraphQL.
        
        ## Errores y nulabilidad
        
        Usar formatError y los mensajes de autorizacion-rol, sin reflejar entrada, SQL ni trazas.
        
        | Caso | extensions.code | Mensaje |
        |---|---|---|
        | Sin sesión | UNAUTHENTICATED | Necesitás iniciar sesión. |
        | Rol insuficiente | FORBIDDEN | No tenés permisos para esta operación. |
        | Argumentos, transición o estado de origen inválidos al modificar | BAD_USER_INPUT | Los datos enviados no son válidos. |
        | Pedido ausente al modificar | NOT_FOUND | El recurso no existe. |
        | Estado desconocido al leer o fallo inesperado | INTERNAL_SERVER_ERROR | Error interno. |
        
        Los errores de los campos raíz no anulables propagan null hasta data. En pedido.mesa.pedidos el error se propaga hasta mesa y conserva los demás campos del pedido. Los errores de validación previos a la ejecución pueden omitir data.
        
        ## Riesgos y migración
        
        GET REST permite consultar datos de clientes y PATCH permite eludir los permisos y las transiciones de GraphQL, incluso sobrescribir el resultado de una operación válida. Registrar ambos riesgos en el PR y acordar su corrección o retiro por separado. No convertir las vulnerabilidades en requisitos de regresión. Para revertir la integración, retirar los resolvers nuevos conservando REST y los datos. No se requieren cambios de esquema.
        '@ + [Environment]::NewLine,[Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-PlanningStatus; Get-Content -Encoding UTF8 $c/proposal.md; Get-ChildItem -Force $c -Name
    
    Name      Length
    ----      ------
    design.md   6124
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos
    tasks
    
    
    
    id       status  requires
    --       ------  --------
    proposal done    {}
    specs    ready   {proposal}
    design   done    {proposal}
    tasks    blocked {specs, design}
    
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\proposal.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\specs\**\*.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\design.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\tasks.md
    # Gestión de pedidos
    
    ## Why
    
    La funcionalidad 6 permite al personal consultar la cola de pedidos y actualizar su estado. El listado de cada mesa necesita los mismos filtros y límites que la consulta general, y dos acciones incompatibles sobre un pedido deben resolverse sin perder actualizaciones.
    
    ## What Changes
    
    - Compartir el listado parametrizado entre Query.pedidos y Mesa.pedidos, con autorización independiente para BARISTA, MOZO y ADMIN.
    - Habilitar cambiarEstadoPedido para BARISTA y ADMIN con validación de entradas y transiciones atómicas en el servicio.
    - Conservar GET y PATCH REST durante la migración y registrar el riesgo de elusión de permisos y transiciones.
    
    ## Capabilities
    
    ### New Capabilities
    
    - `gestion-pedidos`: listado del personal y control del ciclo de vida de los pedidos.
    
    ### Modified Capabilities
    
    Ninguna.
    
    ## Impact
    
    La implementación futura afecta a los resolvers, al servicio de pedidos y a las pruebas de integración. Completa el listado que necesita consulta-pedido y reutiliza autorizacion-rol. Conserva el SDL, la base y el front. DataLoader, su caché y sus pruebas quedan para la funcionalidad 10.
    .openspec.yaml
    design.md
    proposal.md
    ✓ • 1.10s

## Assistant

Creé `design.md` con el SDL, las cuatro decisiones y la estrategia de bloqueo por fila. Ahora voy a especificar los casos de autorización, filtros y transiciones, incluido el resultado esperado cuando dos solicitudes compiten.

## Activity

    $ $c='openspec/changes/gestion-pedidos'; function Show-PlanningStatus { $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $s.changeRoot; $s.applyRequires; $s.artifacts | Format-Table id,status,requires; $s.artifactPaths.psobject.Properties.Value.resolvedOutputPath }; function Show-PlanningGuide($name){$i=openspec instructions $name --change gestion-pedidos --json | ConvertFrom-Json; $i.template -split "`n" | Where-Object {$_ -match '^#'}; $i.rules; $i.instruction.Substring(0,[Math]::Min(620,$i.instruction.Length))}; $ErrorActionPreference='Stop'; $p=Join-Path $c 'specs/gestion-pedidos/spec.md'; if(Test-Path $p){throw 'Ya existe'}; if((Get-Item $c).LinkType -or (Test-Path $c/specs)){throw 'Revisar ruta'}; New-Item -ItemType Directory -Path $c/specs/gestion-pedidos | Out-Null; [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Gestión de pedidos
        
        ## Purpose
        
        Permitir al personal consultar pedidos por mesa y estado y aplicar únicamente las transiciones autorizadas, incluso ante solicitudes concurrentes.
        
        ## ADDED Requirements
        
        ### Requirement: Acceso al listado
        
        El sistema SHALL exigir BARISTA, MOZO o ADMIN en Query.pedidos y Mesa.pedidos antes de consultar el listado.
        
        #### Scenario: CA-1 Listado restringido para un visitante sin sesión
        
        - **GIVEN** un visitante sin sesión y un pedido con mesa
        - **WHEN** se consulta por separado pedidos y pedido.mesa.pedidos mediante alias y fragmentos
        - **THEN** cada consulta devuelve extensions.code UNAUTHENTICATED sin ejecutar el listado. En la raíz data es null y en el detalle mesa es null con el estado del pedido visible.
        
        #### Scenario: CA-2 Listado restringido para una sesión CLIENTE
        
        - **GIVEN** una sesión CLIENTE y un pedido con mesa
        - **WHEN** se consulta por separado pedidos y pedido.mesa.pedidos mediante alias y fragmentos
        - **THEN** cada consulta devuelve extensions.code FORBIDDEN sin ejecutar el listado. En la raíz data es null y en el detalle mesa es null con el estado del pedido visible.
        
        #### Scenario: CA-3 Personal autorizado
        
        - **GIVEN** sesiones BARISTA, MOZO y ADMIN y pedidos de dos mesas
        - **WHEN** cada rol consulta el listado general y el de una mesa
        - **THEN** recibe todos los pedidos pertinentes sin errores y el listado anidado solo contiene los de la mesa padre.
        
        #### Scenario: CA-4 Sin coincidencias
        
        - **GIVEN** personal habilitado y una selección sin resultados
        - **WHEN** se consulta una colección vacía o se filtra por un estado sin coincidencias en una mesa
        - **THEN** se devuelve [] sin errores.
        
        ### Requirement: Filtros y límites
        
        El sistema SHALL compartir las reglas de selección entre ambos listados para usuarios autorizados, con filtros antes del orden descendente por ID y del límite.
        
        #### Scenario: CA-5 Filtros nulos
        
        - **GIVEN** pedidos de mesa y para retirar
        - **WHEN** se omiten los filtros y luego se envían como null
        - **THEN** ambas consultas generales incluyen retiros y producen los mismos resultados. En Mesa.pedidos se conserva siempre la mesa padre.
        
        #### Scenario: CA-6 Mesa válida
        
        - **GIVEN** pedidos de mesas 1, 2 y 20 y para retirar
        - **WHEN** se consulta pedidos con mesaId 1 y luego 20
        - **THEN** cada resultado contiene solo pedidos de la mesa indicada y excluye retiros.
        
        #### Scenario: CA-7 Mesa inválida
        
        - **GIVEN** una sesión autorizada
        - **WHEN** se prueba mesaId 0, negativo o 21
        - **THEN** se obtiene extensions.code BAD_USER_INPUT sin ejecutar el listado.
        
        #### Scenario: CA-8 Estado y representación
        
        - **GIVEN** pedidos en abierto, preparando, listo, entregado y cancelado
        - **WHEN** se filtra en ambos listados por PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO y CANCELADO respectivamente
        - **THEN** cada filtro incluye solo las filas correspondientes y devuelve el enum solicitado.
        
        #### Scenario: CA-9 Filtros combinados
        
        - **GIVEN** dos mesas con estados distintos y compartidos
        - **WHEN** se combina mesaId con estado y se consulta el mismo estado desde esa mesa
        - **THEN** ambos resultados coinciden y cumplen las dos condiciones.
        
        #### Scenario: CA-10 Límite predeterminado
        
        - **GIVEN** más de 100 coincidencias en una mesa
        - **WHEN** se omite limit y se repite con null en ambos listados
        - **THEN** se obtienen los mismos 50 ID más altos en orden descendente.
        
        #### Scenario: CA-11 Límites válidos
        
        - **GIVEN** más de 100 coincidencias intercaladas con pedidos de otro estado
        - **WHEN** se filtra por estado con limit 1, 7 y 100 en ambos listados
        - **THEN** se devuelven respectivamente los 1, 7 y 100 mayores ID coincidentes en orden descendente.
        
        #### Scenario: CA-12 Límites rechazados
        
        - **GIVEN** personal autorizado
        - **WHEN** se envía limit 0, negativo o 101 en ambos campos
        - **THEN** se obtiene extensions.code BAD_USER_INPUT sin ejecutar el listado.
        
        #### Scenario: CA-13 Lectura parametrizada y detalle
        
        - **GIVEN** varios pedidos con productos repetidos e inactivos
        - **WHEN** se listan con filtros y límite solicitando cliente, ítems, productos, subtotales y total
        - **THEN** mesa, estado, límite e identificadores se ligan como parámetros SQL. Se conservan líneas e importes históricos y se resuelven los productos por lote sin consultas por fila.
        
        #### Scenario: CA-14 Estado persistido desconocido
        
        - **GIVEN** un pedido con estado fuera del enum
        - **WHEN** se pide su estado en ambos listados sin filtro de estado
        - **THEN** se obtiene extensions.code INTERNAL_SERVER_ERROR y «Error interno.» sin exponer el valor almacenado.
        
        ### Requirement: Autorización y entrada de cambiarEstadoPedido
        
        El sistema SHALL restringir la mutación a BARISTA y ADMIN y preservar el pedido ante todo rechazo.
        
        #### Scenario: CA-15 Mutación rechazada para un visitante sin sesión
        
        - **GIVEN** un visitante sin sesión y un pedido PENDIENTE
        - **WHEN** se solicita EN_PREPARACION
        - **THEN** se devuelve extensions.code UNAUTHENTICATED antes de acceder al pedido y el estado permanece PENDIENTE.
        
        #### Scenario: CA-16 Mutación rechazada para una sesión MOZO o CLIENTE
        
        - **GIVEN** una sesión MOZO o CLIENTE y un pedido PENDIENTE
        - **WHEN** se solicita EN_PREPARACION
        - **THEN** se devuelve extensions.code FORBIDDEN antes de acceder al pedido y el estado permanece PENDIENTE.
        
        #### Scenario: CA-17 ID inválido
        
        - **GIVEN** una sesión habilitada
        - **WHEN** se envía un ID vacío, con espacios, texto, signo, fracción, exponente, cero o superior a 2147483647
        - **THEN** se responde con extensions.code BAD_USER_INPUT sin acceder al pedido.
        
        #### Scenario: CA-18 Pedido inexistente
        
        - **GIVEN** personal habilitado y un ID decimal válido sin fila
        - **WHEN** se solicita cambiar su estado
        - **THEN** se devuelve extensions.code NOT_FOUND sin modificar datos.
        
        #### Scenario: CA-19 Validación de GraphQL
        
        - **GIVEN** una operación con argumento obligatorio ausente o null, tipo incompatible o enum desconocido
        - **WHEN** se envía la mutación o un filtro de estado inválido
        - **THEN** se devuelve extensions.code BAD_USER_INPUT antes de ejecutar el resolver.
        
        ### Requirement: Ciclo de vida
        
        El sistema SHALL aplicar atómicamente solo los cuatro cambios permitidos y conservar los demás datos del pedido.
        
        #### Scenario: CA-20 Preparación y entrega
        
        - **GIVEN** pedidos PENDIENTE y sesiones BARISTA y ADMIN
        - **WHEN** cada rol avanza su pedido a EN_PREPARACION, luego LISTO y luego ENTREGADO
        - **THEN** cada respuesta entrega el mismo ID y el nuevo estado. Se persisten preparando, listo y entregado en orden sin alterar mesa, cliente, ítems ni total.
        
        #### Scenario: CA-21 Cancelación inicial
        
        - **GIVEN** un pedido PENDIENTE y personal habilitado para modificarlo
        - **WHEN** se solicita CANCELADO
        - **THEN** la respuesta devuelve CANCELADO y queda guardado cancelado.
        
        #### Scenario: CA-22 Transiciones inválidas
        
        - **GIVEN** los cinco estados conocidos y usuarios habilitados
        - **WHEN** se prueban los 21 pares de origen y destino ajenos a las cuatro transiciones permitidas, incluidas repeticiones, retrocesos, saltos y salidas de estados finales
        - **THEN** cada intento devuelve extensions.code BAD_USER_INPUT y conserva la fila original.
        
        #### Scenario: CA-23 Modificación de estado desconocido
        
        - **GIVEN** un pedido con estado persistido ajeno al enum y una sesión autorizada
        - **WHEN** se solicita un destino válido
        - **THEN** se obtiene extensions.code BAD_USER_INPUT y se conserva el valor original.
        
        #### Scenario: CA-24 Transiciones concurrentes
        
        - **GIVEN** un pedido PENDIENTE y dos solicitudes autorizadas independientes
        - **WHEN** una solicita EN_PREPARACION y la otra CANCELADO sobre el mismo ID con ejecución solapada
        - **THEN** exactamente una tiene éxito y la otra devuelve extensions.code BAD_USER_INPUT. Una lectura posterior confirma el estado de la única ganadora, cualquiera sea el orden.
        
        #### Scenario: CA-25 Escritura parametrizada y reversión
        
        - **GIVEN** un pedido PENDIENTE
        - **WHEN** se observa la transición autorizada y se simula un fallo después de actualizar y antes de confirmar
        - **THEN** ID y estado se ligan como parámetros SQL. Se devuelve extensions.code INTERNAL_SERVER_ERROR y el pedido sigue PENDIENTE sin bloqueos pendientes.
        
        ### Requirement: Errores y migración
        
        El sistema SHALL sanear los errores de GraphQL y preservar transitoriamente el contrato REST.
        
        #### Scenario: CA-26 Mensajes seguros
        
        - **GIVEN** errores de permisos, entrada, ausencia e internos
        - **WHEN** se inspeccionan las respuestas GraphQL
        - **THEN** cada extensions.code conserva el mensaje fijo en castellano definido en el diseño sin entrada reflejada, SQL ni trazas.
        
        #### Scenario: CA-27 Compatibilidad REST
        
        - **GIVEN** más de 100 pedidos y uno abierto
        - **WHEN** el front consulta GET /api/pedidos con y sin mesa y PATCH /api/pedidos/:id/estado con preparando
        - **THEN** se conservan formato, estados HTTP y orden del listado anterior sin límite GraphQL implícito. El cambio válido sigue devolviendo preparando.
        '@ + [Environment]::NewLine,[Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-PlanningStatus; Show-PlanningGuide tasks; Get-Content -Encoding UTF8 $c/design.md,$p | Select-String '^#|^[1-4]\.'
    
    Name    Length
    ----    ------
    spec.md   9016
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos
    tasks
    
    
    
    id       status requires
    --       ------ --------
    proposal done   {}
    specs    done   {proposal}
    design   done   {proposal}
    tasks    ready  {specs, design}
    
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\proposal.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\specs\**\*.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\design.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\tasks.md
    # Tasks
    ## 1. <!-- Task Group Name -->
    ## 2. <!-- Task Group Name -->
    Cada tarea de implementación va precedida por una tarea de test que cita sus criterios CA-N.
    Create the task list that breaks down the implementation work.
    
    Before writing tasks, check design.md for Open Questions. If any of them
    would change what gets built, resolve them with the user first - do not
    bake an unstated assumption into the task list.
    
    **IMPORTANT: Follow the template below for tracked tasks.** The apply phase parses
    checkbox format to track progress. A box holding only `x` counts as done,
    upper or lower case and with any spacing, so `- [ x]` is done too. Every
    other marker, including `- [~]`, `- [-]` and an empty `- []`, reads as
    unfinished. A line with no checkbox is not tracked at all.
    
    G
    
    # Diseño de gestión de pedidos
    ## Contexto y alcance
    ## Cuatro decisiones aprobadas para revisar en el PR
    1. **Listado.** Omitir filtros nulos. Normalizar limit omitido o null a 50. Aceptar 1 a 100 inclusive y rechazar los
    demás valores con BAD_USER_INPUT. Aplicar los filtros antes de ordenar por ID descendente y limitar.
    2. **ID de la mutación.** Tras la coerción de ID!, aceptar solo dígitos decimales con valor entre 1 y 2147483647
    (SERIAL). Rechazar el resto con BAD_USER_INPUT. Un identificador válido ausente produce NOT_FOUND porque la mutación
    devuelve Pedido! y no puede expresar ausencia mediante null sin error.
    3. **REST transitorio.** Conservar GET y PATCH con sus formas de respuesta, estados HTTP y comportamiento actual.
    Mantener el listado REST sin límite implícito. El equipo debe revisar el riesgo de elusión descrito abajo.
    4. **Estado persistido desconocido.** Al leer un valor ajeno al enum, informar INTERNAL_SERVER_ERROR saneado. Al
    intentar modificar esa fila, devolver BAD_USER_INPUT sin alterarla. Un enum inválido enviado por el cliente falla
    durante la validación o coerción con BAD_USER_INPUT.
    ## Permisos y listado compartido
    ## Transiciones y atomicidad
    ## Errores y nulabilidad
    ## Riesgos y migración
    # Gestión de pedidos
    ## Purpose
    ## ADDED Requirements
    ### Requirement: Acceso al listado
    #### Scenario: CA-1 Listado restringido para un visitante sin sesión
    #### Scenario: CA-2 Listado restringido para una sesión CLIENTE
    #### Scenario: CA-3 Personal autorizado
    #### Scenario: CA-4 Sin coincidencias
    ### Requirement: Filtros y límites
    #### Scenario: CA-5 Filtros nulos
    #### Scenario: CA-6 Mesa válida
    #### Scenario: CA-7 Mesa inválida
    #### Scenario: CA-8 Estado y representación
    #### Scenario: CA-9 Filtros combinados
    #### Scenario: CA-10 Límite predeterminado
    #### Scenario: CA-11 Límites válidos
    #### Scenario: CA-12 Límites rechazados
    #### Scenario: CA-13 Lectura parametrizada y detalle
    #### Scenario: CA-14 Estado persistido desconocido
    ### Requirement: Autorización y entrada de cambiarEstadoPedido
    #### Scenario: CA-15 Mutación rechazada para un visitante sin sesión
    #### Scenario: CA-16 Mutación rechazada para una sesión MOZO o CLIENTE
    #### Scenario: CA-17 ID inválido
    #### Scenario: CA-18 Pedido inexistente
    #### Scenario: CA-19 Validación de GraphQL
    ### Requirement: Ciclo de vida
    #### Scenario: CA-20 Preparación y entrega
    #### Scenario: CA-21 Cancelación inicial
    #### Scenario: CA-22 Transiciones inválidas
    #### Scenario: CA-23 Modificación de estado desconocido
    #### Scenario: CA-24 Transiciones concurrentes
    #### Scenario: CA-25 Escritura parametrizada y reversión
    ### Requirement: Errores y migración
    #### Scenario: CA-26 Mensajes seguros
    #### Scenario: CA-27 Compatibilidad REST
    
    
    ✓ • 2.06s

## Assistant

Creé `spec.md` con 27 criterios. CA-22 cubre los 21 pares de estados inválidos, CA-24 verifica que solo una transición incompatible tenga éxito y CA-25 comprueba la reversión ante un fallo. Voy a vincular cada criterio con sus tareas RED → GREEN y validar el cambio.

## Activity

    $ $c='openspec/changes/gestion-pedidos'; function Show-PlanningStatus { $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $s.changeRoot; $s.applyRequires; $s.artifacts | Format-Table id,status,requires; $s.artifactPaths.psobject.Properties.Value.resolvedOutputPath }; function Show-PlanningGuide($name){$i=openspec instructions $name --change gestion-pedidos --json | ConvertFrom-Json; $i.template -split "`n" | Where-Object {$_ -match '^#'}; $i.rules; $i.instruction.Substring(0,[Math]::Min(620,$i.instruction.Length))}; $ErrorActionPreference='Stop'; $p=Join-Path $c 'tasks.md'; if(Test-Path $p){throw 'Ya existe'};  [IO.File]::WriteAllText((Join-Path (Get-Location) $p), @'
        # Tareas de gestión de pedidos
        
        Requerir aprobación manual antes de implementar cada cambio. Seguir el orden de AGENTS.md (spec, test en rojo, funcionalidad en verde y refactorización si corresponde). Crear un test por criterio con nombre «CA-N: comportamiento». Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Registrar los fallos esperados en RED y conservar las regresiones que ya pasen. Nunca modificar pruebas para hacerlas pasar.
        
        ## 1. Preparación
        
        - [ ] 1.1 Confirmar aprobación y disponibilidad del servidor GraphQL, tipos generados, controles de rol y adaptadores de consulta-pedido. Registrar la línea de base de los comandos del grupo 6 y la estrategia para aislar y restaurar datos sin vaciar tablas compartidas.
        
        ## 2. Autorización previa al listado
        
        - [ ] 2.1 RED para CA-1, CA-2, CA-3 y CA-4. Incluir las pruebas en npm test. Con un doble del listado comprobar ambas rutas, roles, alias, fragmentos, listas vacías y propagación de null. Citar autorizacion-rol CA-1 a CA-5 y CA-17 a CA-19.
        - [ ] 2.2 GREEN para CA-1, CA-2, CA-3 y CA-4. Integrar requerirRol en ambos campos antes de delegar y mantener la protección de Pedido.cliente. Verificar que el doble solo recibe llamadas autorizadas y que Mesa.pedidos toma la mesa del padre.
        
        ## 3. Listado real compartido
        
        - [ ] 3.1 RED para CA-5, CA-6, CA-7, CA-8 y CA-9. Preparar dos mesas y retiros, comparar filtros nulos, extremos de mesa, los cinco estados y combinaciones. Repetir CA-3 y CA-4 contra el servicio real y constatar las diferencias pendientes.
        - [ ] 3.2 RED para CA-10, CA-11, CA-12, CA-13, CA-14 y CA-27. Usar más de 100 coincidencias aisladas, inspeccionar SQL y parámetros, comprobar importes históricos y simular un estado desconocido. Registrar también el contrato previo de GET y PATCH.
        - [ ] 3.3 GREEN para CA-5, CA-6, CA-7, CA-8, CA-9, CA-10, CA-11 y CA-12. Normalizar y validar argumentos, traducir estados y conectar ambos campos al mismo listado parametrizado con filtros, orden y límite. Verificar la integración real de consulta-pedido CA-17 sin modificar ese cambio.
        - [ ] 3.4 GREEN para CA-13, CA-14 y CA-27. Reutilizar el detalle histórico por lote y sanear estados desconocidos. Comprobar parámetros, ausencia de consultas por fila y compatibilidad REST. Reservar DataLoader, caché y pruebas específicas para la funcionalidad 10.
        
        ## 4. Autorización y validación de la mutación
        
        - [ ] 4.1 RED para CA-15, CA-16, CA-17 y CA-19. Citar autorizacion-rol CA-14 y CA-15. Verificar denegación antes del servicio, identificadores inválidos y errores de coerción sin alteraciones persistidas.
        - [ ] 4.2 GREEN para CA-15, CA-16, CA-17 y CA-19. Proteger el resolver con requerirRol, validar con Zod y traducir argumentos. Verificar los rechazos con el servicio aislado antes de habilitar escrituras.
        
        ## 5. Transiciones atómicas
        
        - [ ] 5.1 RED para CA-18, CA-20, CA-21, CA-22 y CA-23. Citar autorizacion-rol CA-16. Comprobar ausencia, cuatro cambios permitidos, 21 pares rechazados y estado de origen desconocido. Comparar filas antes y después.
        - [ ] 5.2 RED para CA-24. Sincronizar dos solicitudes en conexiones distintas contra el mismo pedido pendiente. Confirmar que se solapan sin depender de pausas fijas. Exigir un éxito, un BAD_USER_INPUT y persistencia exclusiva de la transición ganadora.
        - [ ] 5.3 RED para CA-25 y CA-26. Inspeccionar los parámetros, provocar un fallo entre escritura y confirmación y comprobar reversión, liberación del bloqueo y mensajes fijos para cada código.
        - [ ] 5.4 GREEN para CA-18, CA-20, CA-21, CA-22, CA-23 y CA-24. Implementar en el servicio una transacción con bloqueo de fila, validación del estado vigente, actualización parametrizada y liberación segura. Conectar la mutación y verificar la matriz completa y la competencia entre preparación y cancelación.
        - [ ] 5.5 GREEN para CA-25, CA-26 y CA-27. Verificar la reversión con otra conexión, integrar formatError y comprobar que los errores no exponen detalles internos. Repetir GET y PATCH y documentar en el PR el riesgo de elusión de permisos y transiciones.
        
        ## 6. Verificación integral
        
        - [ ] 6.1 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 27 criterios, las regresiones funcionales y los tipos en verde.
        - [ ] 6.2 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Comprobar la batería en verde y el cierre con ✔. Comparar con la línea de base y señalar validación, permisos, errores y concurrencia para revisión.
        '@ + [Environment]::NewLine,[Text.UTF8Encoding]::new($false)); Get-Item $p | Select-Object Name,Length; Show-PlanningStatus; openspec validate gestion-pedidos --strict; if($LASTEXITCODE -ne 0){throw 'Validación fallida'}; openspec status --change gestion-pedidos; git status -suall
    
    Name     Length
    ----     ------
    tasks.md   4599
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos
    tasks
    
    
    
    id       status requires
    --       ------ --------
    proposal done   {}
    specs    done   {proposal}
    design   done   {proposal}
    tasks    done   {specs, design}
    
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\proposal.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\specs\**\*.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\design.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\tasks.md
    Change 'gestion-pedidos' is valid
    - Loading change status...
    Change: gestion-pedidos
    Schema: spec-driven
    Change root: C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos
    Progress: 4/4 artifacts complete
    
    [x] proposal
    [x] specs
    [x] design
    [x] tasks
    
    All planning artifacts complete!
    Next: openspec instructions apply --change "gestion-pedidos" --json
    ?? openspec/changes/gestion-pedidos/.openspec.yaml
    ?? openspec/changes/gestion-pedidos/design.md
    ?? openspec/changes/gestion-pedidos/proposal.md
    ?? openspec/changes/gestion-pedidos/specs/gestion-pedidos/spec.md
    ?? openspec/changes/gestion-pedidos/tasks.md
    ✓ • 2.92s

## Activity

    $ $t=Get-Content -Encoding UTF8 openspec/changes/gestion-pedidos/tasks.md; foreach($phase in 'RED','GREEN'){ $ids=[regex]::Matches((($t | Where-Object {$_ -match "$phase para"}) -join ' '),'CA-(\d+)') | ForEach-Object {$_.Groups[1].Value} | Sort-Object -Unique; "$phase $($ids.Count)" }; docker compose exec app npm test | Select-Object -Last 9; git status -sb
    RED 27
    GREEN 27
    1..25
    # tests 48
    # suites 5
    # pass 48
    # fail 0
    # cancelled 0
    # skipped 0
    # todo 0
    # duration_ms 6599.026518
    ## feat/gestion-pedidos
    ?? openspec/changes/gestion-pedidos/
    ✓ • 7.15s

## Assistant

Creé el change **`gestion-pedidos`** en la rama `feat/gestion-pedidos` mediante `openspec-propose`.

### Artefactos generados

- [proposal.md](openspec/changes/gestion-pedidos/proposal.md) — Alcance de la funcionalidad 6.
- [design.md](openspec/changes/gestion-pedidos/design.md) — SDL, cuatro decisiones aprobadas, permisos, errores y atomicidad.
- [spec.md](openspec/changes/gestion-pedidos/specs/gestion-pedidos/spec.md) — 27 criterios de aceptación GIVEN / WHEN / THEN.
- [tasks.md](openspec/changes/gestion-pedidos/tasks.md) — Tareas organizadas en ciclos RED → GREEN.

### Aspectos destacados

- Listado compartido entre `pedidos` y `Mesa.pedidos`.
- Autorización independiente en cada resolver sensible.
- Cobertura de las cuatro transiciones válidas y las 21 inválidas.
- **CA-24:** atomicidad ante solicitudes concurrentes mediante transacciones y bloqueo de fila.
- **CA-25:** reversión ante fallos de escritura.
- Compatibilidad REST y documentación del riesgo de elusión.
- DataLoader reservado para la funcionalidad 10.

### Validación

```text
openspec validate gestion-pedidos --strict
Change 'gestion-pedidos' is valid
```

| Verificación | Resultado |
|---|---|
| Artefactos OpenSpec | ✅ 4/4 |
| Criterios con tareas RED y GREEN | ✅ 27/27 |
| Tests funcionales existentes | ✅ 48/48 |
| Tareas marcadas | 0 |

No implementé código, escribí tests nuevos, instalé dependencias, modifiqué otros changes ni `decisiones.md`, ni hice commits.

**Estado: listo para revisión y aprobación manual.**

## User

Retomá el change gestion-pedidos en la rama feat/gestion-pedidos.

Revisé los cuatro artefactos. Antes del PR, ajustá lo siguiente:

- Aclarar el orden de integración con consulta-pedido para evitar dependencias circulares. No exigir que ambos changes estén completamente implementados para iniciar TDD.
- Ampliar CA-20 para verificar la respuesta completa de cambiarEstadoPedido, incluyendo ítems, productos e importes históricos solicitados.
- Reutilizar el mapeo de estados y el tratamiento de estados desconocidos con consulta-pedido, sin duplicar lógica.
- Actualizar las tareas correspondientes y verificar las referencias a consulta-pedido.

Conservá los 27 criterios, las cuatro decisiones aprobadas y la atomicidad de las transiciones.

Validá con openspec validate gestion-pedidos --strict.

Aprobación manual para cada cambio. Modificá únicamente los artefactos del change. No implementes código, no escribas tests, no marques tareas ni hagas commits.

## Assistant

Voy a usar `openspec-update-change` para contrastar las referencias entre ambos cambios y revisar cómo iniciar TDD sin depender de que el otro esté terminado. Te mostraré los ajustes por artefacto para su aprobación manual.

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md | Select-String '14 \||28 \||31 \|'; git status -sb; (openspec list --json | ConvertFrom-Json).root; $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $s.artifacts | Format-Table id,status; $s.artifactPaths.psobject.Properties.Value.existingOutputPaths; Get-Content -Encoding UTF8 $s.artifactPaths.psobject.Properties.Value.existingOutputPaths | Select-String 'consulta-pedido|CA-20|estado desconocido|adaptador|mapeo|traduc|\[ \]|cada respuesta'; rg -n 'CA-17|4\.3 |4\.4 |mape|estado|lote' openspec/changes/consulta-pedido/tasks.md openspec/changes/consulta-pedido/design.md
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ Get-Content -Encoding UTF8 decisiones.md | Select-String '14 \||28 \||31 \|'; git status -sb; (openspec list --json | ConvertFrom-Json).root; $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $s.artifacts | Format-Table id,status; $s.artifactPaths.psobject.Properties.Value.existingOutputPaths; Get-Content -Encoding UTF8 $s.artifactPaths.psobject.Properties.Value.existingOutputPaths | Select-String 'consulta-pedido|CA-20|estado desconocido|adaptador|mapeo|traduc|\[ \]|cada respuesta'; rg -n 'CA-17|4\.3 |4\.4 |mape|estado|lote' openspec/changes/consulta-pedido/tasks.md openspec/changes/consulta-pedido/design.md
    
    | 14 | Estados de pedido | Se mapean en el resolver: PENDIENTE a `abierto`, EN_PREPARACION a `preparando`, LISTO a
    `listo`, ENTREGADO a `entregado` y CANCELADO a `cancelado`. Las transiciones válidas se controlan en el service. Se
    agrega "cancelado" al front. | La base y el front usan minúsculas en español. |
    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol,
    `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado
    (falla 30). |
    | 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y
    todo error sin código esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no
    está en la lista de códigos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de
    `actualizarUsuario`. |
    ## feat/gestion-pedidos
    ?? openspec/changes/gestion-pedidos/
    
    path   : C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4
    source : nearest
    
    
    
    
    id       status
    --       ------
    proposal done
    specs    done
    design   done
    tasks    done
    
    
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\proposal.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\specs\gestion-pedidos\spec.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\design.md
    C:\Users\alefa\OneDrive\Documentos\.UTN TUP\Programación IV\cafeteria-origen-tp4\openspec\changes\gestion-pedidos\tasks.md
    
    openspec/changes/consulta-pedido/tasks.md:19:- [ ] 3.4 GREEN para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Mapear estados, mesa y fecha, cargar productos por lote parametrizado incluyendo inactivos y usar importes guardados. Verificar que no haya consultas por ítem y repetir las pruebas de privacidad y REST. Reservar DataLoader, su caché por solicitud y sus pruebas específicas para la funcionalidad 10.
    openspec/changes/consulta-pedido/tasks.md:23:- [ ] 4.1 RED para CA-15, CA-16 y CA-17. Citar CA-17 a CA-19 de autorizacion-rol. Usar fragmentos y un doble del listado compartido. Comprobar códigos, propagación hasta mesa y ausencia de llamadas sin permiso. Verificar la delegación para los tres roles autorizados con dos mesas.
    openspec/changes/consulta-pedido/tasks.md:24:- [ ] 4.2 GREEN para CA-15, CA-16 y CA-17. Aplicar requerirRol antes de delegar la mesa y los argumentos. Verificar con el doble que solo el personal recibe los pedidos de la mesa y se conservan los campos hermanos. Dejar el listado, filtros y límites a gestión de pedidos.
    openspec/changes/consulta-pedido/tasks.md:25:- [ ] 4.3 RED para CA-17 cuando esté disponible el listado de gestión de pedidos. Repetir el escenario con el servicio real y verificar la integración pendiente para las dos mesas.
    openspec/changes/consulta-pedido/tasks.md:26:- [ ] 4.4 GREEN para CA-17 tras disponer de esa dependencia. Conectar el servicio compartido sin duplicar su lógica y comprobar los resultados por mesa y los rechazos de CA-15 y CA-16.
    openspec/changes/consulta-pedido/tasks.md:31:- [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Verificar la batería en verde y el cierre con ✔. Comparar con el estado inicial y señalar validación, permisos y errores para revisión.
    openspec/changes/consulta-pedido/design.md:16:  estado: EstadoPedido!
    openspec/changes/consulta-pedido/design.md:28:  pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
    openspec/changes/consulta-pedido/design.md:40:3. **REST transitorio.** Conservar la forma de respuesta y los estados de GET /api/pedidos/:id para el front. Revisar por separado la exposición del nombre del cliente.
    openspec/changes/consulta-pedido/design.md:45:Query.pedido es público. Delegar en `obtenerConItems` de `src/services/pedidos.service.ts`, que liga el ID mediante $1 en ambas consultas y corta si falta la cabecera. El JOIN solo aporta el nombre del producto. Completar Producto con una consulta por lote parametrizada para los identificadores de las líneas, incluidos los productos inactivos. Asociar los resultados por ID y conservar las líneas repetidas. Evitar una consulta por línea. Mantener los tipos generados y TypeScript estricto sin `any`.
    openspec/changes/consulta-pedido/design.md:47:En los resolvers convertir mesa de texto a numero o null para retiro, creado_en a cadena ISO y los estados según la decisión 14.
    openspec/changes/consulta-pedido/design.md:57:Aplicar `tieneRol` en Pedido.cliente y `requerirRol` en Mesa.pedidos antes de listar. Ambos admiten BARISTA, MOZO y ADMIN. Sin permiso, cliente vale null sin error. La lista no anulable propaga el error hasta mesa y conserva los campos hermanos del pedido. Cubrir alias y fragmentos con los mismos controles. Referencias de autorizacion-rol para la consulta • CA-6 a CA-9 y CA-17 a CA-19.
    openspec/changes/consulta-pedido/design.md:64:- **CA-11 y funcionalidad 10.** La lectura por lote debe funcionar sin esperar a DataLoader. El cambio de la funcionalidad 10 se ocupará de implementarlo, de la caché por solicitud y de las pruebas específicas de ambos.
    openspec/changes/consulta-pedido/design.md:65:- **CA-17 y gestión de pedidos.** Tras autorizar al personal, delegar la mesa y los argumentos en el listado compartido que aportará el futuro cambio de gestión de pedidos. Ese cambio será responsable de filtrar por mesa y estado y aplicar el límite (50 por defecto, máximo 100). Verificar aquí la delegación con un doble de prueba. La integración real queda pendiente hasta disponer del servicio, sin duplicar el listado ni usar el doble en producción.
    La implementación futura afecta a los resolvers, al servicio de pedidos y a las pruebas de integración. Completa el
    listado que necesita consulta-pedido y reutiliza autorizacion-rol. Conserva el SDL, la base y el front. DataLoader, su
    caché y sus pruebas quedan para la funcionalidad 10.
    #### Scenario: CA-20 Preparación y entrega
    - **THEN** cada respuesta entrega el mismo ID y el nuevo estado. Se persisten preparando, listo y entregado en orden
    sin alterar mesa, cliente, ítems ni total.
    #### Scenario: CA-23 Modificación de estado desconocido
    Conectar el listado real previsto en consulta-pedido CA-17 y tareas 4.3 y 4.4. Reutilizar el adaptador de Pedido, la
    lectura por lote para ítems y productos y los importes históricos. Evitar consultas individuales por pedido o línea.
    Mantener el filtro de activos fuera de las compras históricas.
    El resolver valida los argumentos con Zod después de comprobar el rol y traduce entre el enum y el texto de la base
    según la decisión 14. El servicio admite exclusivamente estas aristas.
    | Estado desconocido al leer o fallo inesperado | INTERNAL_SERVER_ERROR | Error interno. |
    - [ ] 1.1 Confirmar aprobación y disponibilidad del servidor GraphQL, tipos generados, controles de rol y adaptadores
    de consulta-pedido. Registrar la línea de base de los comandos del grupo 6 y la estrategia para aislar y restaurar
    datos sin vaciar tablas compartidas.
    - [ ] 2.1 RED para CA-1, CA-2, CA-3 y CA-4. Incluir las pruebas en npm test. Con un doble del listado comprobar ambas
    rutas, roles, alias, fragmentos, listas vacías y propagación de null. Citar autorizacion-rol CA-1 a CA-5 y CA-17 a
    CA-19.
    - [ ] 2.2 GREEN para CA-1, CA-2, CA-3 y CA-4. Integrar requerirRol en ambos campos antes de delegar y mantener la
    protección de Pedido.cliente. Verificar que el doble solo recibe llamadas autorizadas y que Mesa.pedidos toma la mesa
    del padre.
    - [ ] 3.1 RED para CA-5, CA-6, CA-7, CA-8 y CA-9. Preparar dos mesas y retiros, comparar filtros nulos, extremos de
    mesa, los cinco estados y combinaciones. Repetir CA-3 y CA-4 contra el servicio real y constatar las diferencias
    pendientes.
    - [ ] 3.2 RED para CA-10, CA-11, CA-12, CA-13, CA-14 y CA-27. Usar más de 100 coincidencias aisladas, inspeccionar SQL
    y parámetros, comprobar importes históricos y simular un estado desconocido. Registrar también el contrato previo de
    GET y PATCH.
    - [ ] 3.3 GREEN para CA-5, CA-6, CA-7, CA-8, CA-9, CA-10, CA-11 y CA-12. Normalizar y validar argumentos, traducir
    estados y conectar ambos campos al mismo listado parametrizado con filtros, orden y límite. Verificar la integración
    real de consulta-pedido CA-17 sin modificar ese cambio.
    - [ ] 3.4 GREEN para CA-13, CA-14 y CA-27. Reutilizar el detalle histórico por lote y sanear estados desconocidos.
    Comprobar parámetros, ausencia de consultas por fila y compatibilidad REST. Reservar DataLoader, caché y pruebas
    específicas para la funcionalidad 10.
    - [ ] 4.1 RED para CA-15, CA-16, CA-17 y CA-19. Citar autorizacion-rol CA-14 y CA-15. Verificar denegación antes del
    servicio, identificadores inválidos y errores de coerción sin alteraciones persistidas.
    - [ ] 4.2 GREEN para CA-15, CA-16, CA-17 y CA-19. Proteger el resolver con requerirRol, validar con Zod y traducir
    argumentos. Verificar los rechazos con el servicio aislado antes de habilitar escrituras.
    - [ ] 5.1 RED para CA-18, CA-20, CA-21, CA-22 y CA-23. Citar autorizacion-rol CA-16. Comprobar ausencia, cuatro
    cambios permitidos, 21 pares rechazados y estado de origen desconocido. Comparar filas antes y después.
    - [ ] 5.2 RED para CA-24. Sincronizar dos solicitudes en conexiones distintas contra el mismo pedido pendiente.
    Confirmar que se solapan sin depender de pausas fijas. Exigir un éxito, un BAD_USER_INPUT y persistencia exclusiva de
    la transición ganadora.
    - [ ] 5.3 RED para CA-25 y CA-26. Inspeccionar los parámetros, provocar un fallo entre escritura y confirmación y
    comprobar reversión, liberación del bloqueo y mensajes fijos para cada código.
    - [ ] 5.4 GREEN para CA-18, CA-20, CA-21, CA-22, CA-23 y CA-24. Implementar en el servicio una transacción con bloqueo
    de fila, validación del estado vigente, actualización parametrizada y liberación segura. Conectar la mutación y
    verificar la matriz completa y la competencia entre preparación y cancelación.
    - [ ] 5.5 GREEN para CA-25, CA-26 y CA-27. Verificar la reversión con otra conexión, integrar formatError y comprobar
    que los errores no exponen detalles internos. Repetir GET y PATCH y documentar en el PR el riesgo de elusión de
    permisos y transiciones.
    - [ ] 6.1 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 27
    criterios, las regresiones funcionales y los tipos en verde.
    - [ ] 6.2 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run
    check:security`. Comprobar la batería en verde y el cierre con ✔. Comparar con la línea de base y señalar validación,
    permisos, errores y concurrencia para revisión.
    
    
    ✓ • 2.10s

## Assistant

La guía openspec-update-change pide aprobación por artefacto antes de escribir. ¿Aprobás aclarar en proposal.md que ambos cambios pueden iniciar TDD por separado y compartir el adaptador de Pedido al integrarse?
- Aprobar proposal.md
- Dejarlo sin cambios

¿Aprobás documentar en design.md un único mapeo de estados para ambos cambios, el error saneado al leer y BAD_USER_INPUT al modificar, y conectar Mesa.pedidos cuando estén disponibles el listado y el resolver? Se conserva el bloqueo de fila.
- Aprobar design.md
- Dejarlo sin cambios

¿Aprobás ampliar CA-20 en spec.md para verificar cada respuesta solicitada con ID, estado, fecha, mesa, cliente autorizado, ítems, productos incluso inactivos, cantidades, subtotales y total históricos? El precio unitario se comprueba en la fila porque el SDL no lo expone.
- Aprobar spec.md
- Dejarlo sin cambios

¿Aprobás ajustar tasks.md para iniciar RED con dobles, verificar el mapeo compartido y CA-20 en RED → GREEN y reservar la integración real con consulta-pedido CA-17 (tareas 4.3–4.4) para cuando estén ambas partes?
- Aprobar tasks.md
- Dejarlo sin cambios

## Assistant

Verifiqué que `consulta-pedido` ya prevé usar un doble en las tareas 4.1 y 4.2. La dependencia circular aparece porque `gestion-pedidos` exige los adaptadores desde la tarea 1.1. Propuse dejar esa dependencia para la integración real y conservar el inicio independiente de TDD.

## Activity

    $ openspec validate gestion-pedidos --strict; Select-String -Path openspec/changes/consulta-pedido/specs/consulta-pedido/spec.md -Pattern '#### Scenario: CA-(3|9|10|11|17) '; Select-String -Path src/graphql/schema.graphql -Pattern '^type ItemPedido' -Context 0,4
    Change 'gestion-pedidos' is valid
    
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:25:#### Scenario: CA-3 Estados
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:69:#### Scenario: CA-9 Cambio de precio
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:75:#### Scenario: CA-10 Producto desactivado
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:81:#### Scenario: CA-11 Lectura por lote
    openspec\changes\consulta-pedido\specs\consulta-pedido\spec.md:121:#### Scenario: CA-17 Mesa autorizada
    > src\graphql\schema.graphql:48:type ItemPedido {
      src\graphql\schema.graphql:49:  producto: Producto!
      src\graphql\schema.graphql:50:  cantidad: Int!
      src\graphql\schema.graphql:51:  subtotal: Int!
      src\graphql\schema.graphql:52:}
    
    
    ✓ • 1.05s

## Assistant

Verifiqué las referencias entre `gestion-pedidos` y `consulta-pedido`. Los cuatro ajustes propuestos están pendientes de tu aprobación manual.

La versión actual supera `openspec validate gestion-pedidos --strict`.

Todavía no modifiqué archivos. Una vez aprobados los ajustes, volveré a validar y comprobaré que se conserven los 27 criterios, las cuatro decisiones originales y la atomicidad de las transiciones.

## User

Apruebo los cuatro ajustes propuestos.

Conservá los 27 criterios de aceptación, las cuatro decisiones originales y la atomicidad de las transiciones mediante bloqueo de fila.

Aplicá los cambios y validá con openspec validate gestion-pedidos --strict.

Mostrame el resumen de modificaciones, el nuevo orden de las tareas y el resultado de la validación.

No implementes código, no escribas tests, no marques tareas ni hagas commits.

## Assistant

Voy a aplicar los cuatro ajustes aprobados en `gestion-pedidos` y verificar las referencias, la cobertura RED → GREEN y la conservación del bloqueo de fila antes de validar.

## Activity

    $ $ErrorActionPreference='Stop'; if((git branch --show-current) -ne 'feat/gestion-pedidos'){throw 'Rama incorrecta'}; $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $p=$s.artifactPaths.proposal.existingOutputPaths[0]; $d=$s.artifactPaths.design.existingOutputPaths[0]; $a=$s.artifactPaths.specs.existingOutputPaths[0]; $t=$s.artifactPaths.tasks.existingOutputPaths[0]; git status -sb; Select-String -Path $a -Pattern 'Scenario: CA-20' -Context 0,4
    Failed to create unified exec process: helper_sandbox_lock_failed: lock sandbox bin dir C:\Users\alefa\.codex\.sandbox-bin failed: SetNamedSecurityInfoW sandbox dir failed: 5
    ✗ (-1) • 0ms

## Activity

    $ $ErrorActionPreference='Stop'; if((git branch --show-current) -ne 'feat/gestion-pedidos'){throw 'Rama incorrecta'}; $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $p=$s.artifactPaths.proposal.existingOutputPaths[0]; $d=$s.artifactPaths.design.existingOutputPaths[0]; $a=$s.artifactPaths.specs.existingOutputPaths[0]; $t=$s.artifactPaths.tasks.existingOutputPaths[0]; git status -sb; Select-String -Path $a -Pattern 'Scenario: CA-20' -Context 0,4; Get-Content -Encoding UTF8 $t | Select-String '^##|1\.1 |3\.3 |3\.4 |5\.4 '; Get-Content -Encoding UTF8 $d | Select-String '^##|Conectar el listado|SELECT FOR UPDATE'
    ## feat/gestion-pedidos
    ?? openspec/changes/gestion-pedidos/
    
    > openspec\changes\gestion-pedidos\specs\gestion-pedidos\spec.md:139:#### Scenario: CA-20 Preparación y entrega
      openspec\changes\gestion-pedidos\specs\gestion-pedidos\spec.md:140:
      openspec\changes\gestion-pedidos\specs\gestion-pedidos\spec.md:141:- **GIVEN** pedidos PENDIENTE y sesiones BARISTA
    y ADMIN
      openspec\changes\gestion-pedidos\specs\gestion-pedidos\spec.md:142:- **WHEN** cada rol avanza su pedido a
    EN_PREPARACION, luego LISTO y luego ENTREGADO
      openspec\changes\gestion-pedidos\specs\gestion-pedidos\spec.md:143:- **THEN** cada respuesta entrega el mismo ID y
    el nuevo estado. Se persisten preparando, listo y entregado en orden sin alterar mesa, cliente, ítems ni total.
    ## 1. Preparación
    - [ ] 1.1 Confirmar aprobación y disponibilidad del servidor GraphQL, tipos generados, controles de rol y adaptadores
    de consulta-pedido. Registrar la línea de base de los comandos del grupo 6 y la estrategia para aislar y restaurar
    datos sin vaciar tablas compartidas.
    ## 2. Autorización previa al listado
    ## 3. Listado real compartido
    - [ ] 3.3 GREEN para CA-5, CA-6, CA-7, CA-8, CA-9, CA-10, CA-11 y CA-12. Normalizar y validar argumentos, traducir
    estados y conectar ambos campos al mismo listado parametrizado con filtros, orden y límite. Verificar la integración
    real de consulta-pedido CA-17 sin modificar ese cambio.
    - [ ] 3.4 GREEN para CA-13, CA-14 y CA-27. Reutilizar el detalle histórico por lote y sanear estados desconocidos.
    Comprobar parámetros, ausencia de consultas por fila y compatibilidad REST. Reservar DataLoader, caché y pruebas
    específicas para la funcionalidad 10.
    ## 4. Autorización y validación de la mutación
    ## 5. Transiciones atómicas
    - [ ] 5.4 GREEN para CA-18, CA-20, CA-21, CA-22, CA-23 y CA-24. Implementar en el servicio una transacción con bloqueo
    de fila, validación del estado vigente, actualización parametrizada y liberación segura. Conectar la mutación y
    verificar la matriz completa y la competencia entre preparación y cancelación.
    ## 6. Verificación integral
    ## Contexto y alcance
    ## Cuatro decisiones aprobadas para revisar en el PR
    ## Permisos y listado compartido
    Conectar el listado real previsto en consulta-pedido CA-17 y tareas 4.3 y 4.4. Reutilizar el adaptador de Pedido, la
    lectura por lote para ítems y productos y los importes históricos. Evitar consultas individuales por pedido o línea.
    Mantener el filtro de activos fuera de las compras históricas.
    ## Transiciones y atomicidad
    Usar una operación de servicio para GraphQL con una transacción en una sola conexión de PostgreSQL. Leer por ID
    parametrizado con SELECT FOR UPDATE. Tras adquirir el bloqueo, comprobar existencia y validar la transición contra el
    estado vigente. Actualizar solo estado con parámetros y obtener la fila mediante RETURNING. Confirmar antes de
    responder, revertir ante rechazo o fallo y liberar siempre la conexión. Evitar validar sobre una lectura previa al
    bloqueo, que permitiría sobrescribir una transición concurrente.
    ## Errores y nulabilidad
    ## Riesgos y migración
    
    
    ✓ • 1.17s

## Assistant

La revisión deja dos puntos de integración independientes. `Mesa.pedidos` se conecta cuando estén el resolver y el listado. CA-20 usa el adaptador compartido para comprobar cada respuesta, incluidos los importes de la compra aunque el producto haya cambiado de precio o esté inactivo.

## Activity

    $ $ErrorActionPreference='Stop'; if((git branch --show-current) -ne 'feat/gestion-pedidos'){throw 'Rama incorrecta'}; $s=openspec status --change gestion-pedidos --json | ConvertFrom-Json; $p=$s.artifactPaths.proposal.existingOutputPaths[0]; $d=$s.artifactPaths.design.existingOutputPaths[0]; $a=$s.artifactPaths.specs.existingOutputPaths[0]; $t=$s.artifactPaths.tasks.existingOutputPaths[0]; $files=@{}; $enc=[Text.UTF8Encoding]::new($false); $v=[IO.File]::ReadAllText($p); $nl=if($v.Contains("`r`n")){"`r`n"}else{"`n"};
        $x='Completa el listado que necesita consulta-pedido y reutiliza autorizacion-rol.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Aporta el listado compartido y reutiliza autorizacion-rol. Ambos cambios pueden iniciar TDD por separado con dobles de prueba. Al integrar con consulta-pedido se comparte un único adaptador de Pedido para los estados y el detalle histórico. La conexión de Mesa.pedidos requiere solo el resolver y el servicio de listado.' -replace '\r?\n',$nl))
        $files[$p]=$v
        $v=[IO.File]::ReadAllText($d); $nl=if($v.Contains("`r`n")){"`r`n"}else{"`n"};
        $x='Conectar el listado real previsto en consulta-pedido CA-17 y tareas 4.3 y 4.4. Reutilizar el adaptador de Pedido, la lectura por lote para ítems y productos y los importes históricos. Evitar consultas individuales por pedido o línea. Mantener el filtro de activos fuera de las compras históricas.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('## Orden de integración con consulta-pedido
        
        1. Ambos cambios pueden comenzar TDD en paralelo. Acordar el contrato del listado y del adaptador de Pedido. Usar dobles únicamente en pruebas para aislar los componentes que aún falten. Ningún cambio necesita que el otro esté terminado.
        2. Gestión aporta el servicio de listado y Query.pedidos. Las tareas 4.1 y 4.2 de [consulta-pedido](../consulta-pedido/tasks.md) permiten probar la autorización y delegación de Mesa.pedidos con un doble. Cuando estén disponibles ese resolver y el servicio, conectar ambos según las tareas 4.3 y 4.4 de consulta-pedido y verificar su CA-17. El listado raíz y las transiciones pueden avanzar de forma independiente.
        3. Compartir el adaptador de Pedido en cuanto esté disponible. El primer cambio que necesite el mapeo real lo aporta y el segundo reutiliza la misma implementación. Las pruebas integrales requieren componentes reales. No duplicar resolvers, tablas de conversión ni lógica de listado.
        
        ### Estados y detalle histórico compartidos
        
        Usar una única correspondencia bidireccional de la decisión 14 en la capa de resolvers para consulta pública, listados, filtros y respuesta de la mutación. El reconocimiento de estados debe ser común. Ante un valor almacenado desconocido, la lectura produce INTERNAL_SERVER_ERROR saneado. Al modificar, el servicio verifica el origen bajo bloqueo y rechaza con BAD_USER_INPUT antes de escribir. Las reglas de transición pertenecen al servicio.
        
        Para CA-20, construir la respuesta con el estado de la fila devuelta por RETURNING y resolver los campos solicitados con el adaptador compartido. Conservar fecha, mesa y cliente autorizado. Reutilizar la lectura por lote de ítems y productos, incluidos inactivos, sin consultas individuales por pedido o línea. Calcular cada subtotal con cantidad y precio unitario guardado y devolver el total persistido. El SDL no expone el precio unitario en ItemPedido. Comprobarlo en la base y mediante el subtotal. Ver [consulta-pedido CA-3 y CA-9 a CA-11](../consulta-pedido/specs/consulta-pedido/spec.md) y su tarea 3.4.' -replace '\r?\n',$nl))
        $files[$d]=$v
        $v=[IO.File]::ReadAllText($a); $nl=if($v.Contains("`r`n")){"`r`n"}else{"`n"};
        $x='pedidos PENDIENTE y sesiones BARISTA y ADMIN'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('sesiones BARISTA y ADMIN y pedidos PENDIENTE con mesa, cliente, varias líneas y un producto cuyo precio cambió y que se desactivó después de la compra' -replace '\r?\n',$nl))
        $x='cada rol avanza su pedido a EN_PREPARACION, luego LISTO y luego ENTREGADO'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('cada rol avanza su pedido a EN_PREPARACION, luego LISTO y luego ENTREGADO solicitando en cada mutación id, estado, creadoEn, mesa { numero }, cliente, items { producto { id nombre } cantidad subtotal } y total' -replace '\r?\n',$nl))
        $x='cada respuesta entrega el mismo ID y el nuevo estado. Se persisten preparando, listo y entregado en orden sin alterar mesa, cliente, ítems ni total.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('cada respuesta devuelve sin errores el mismo ID, el nuevo estado, la fecha original, la mesa, el cliente autorizado y todas las líneas con el ID y nombre de cada producto, incluido el inactivo. Se conservan cantidades, subtotales históricos y total original. Se persisten preparando, listo y entregado en orden sin modificar los precios unitarios guardados ni los demás datos del pedido.' -replace '\r?\n',$nl))
        $files[$a]=$v
        $v=[IO.File]::ReadAllText($t); $nl=if($v.Contains("`r`n")){"`r`n"}else{"`n"};
        $x='Confirmar aprobación y disponibilidad del servidor GraphQL, tipos generados, controles de rol y adaptadores de consulta-pedido.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Confirmar aprobación y acordar los contratos del listado y del adaptador de Pedido. Identificar qué componentes están disponibles y comenzar TDD con dobles de prueba para los faltantes sin esperar a que termine consulta-pedido.' -replace '\r?\n',$nl))
        $x='Con un doble del listado comprobar'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Con un doble del listado y una mesa de prueba aislada comprobar' -replace '\r?\n',$nl))
        $x='Repetir CA-3 y CA-4 contra el servicio real y constatar las diferencias pendientes.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Probar el contrato del servicio sin depender de la consulta pública. Contrastar el mapeo con consulta-pedido CA-3.' -replace '\r?\n',$nl))
        $x='Normalizar y validar argumentos, traducir estados y conectar ambos campos al mismo listado parametrizado con filtros, orden y límite. Verificar la integración real de consulta-pedido CA-17 sin modificar ese cambio.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Normalizar y validar argumentos, usar el mapeo bidireccional compartido y conectar Query.pedidos al listado parametrizado con filtros, orden y límite. Repetir CA-3 y CA-4 con el servicio real. Dejar disponible la misma operación para Mesa.pedidos.' -replace '\r?\n',$nl))
        $x='Reutilizar el detalle histórico por lote y sanear estados desconocidos.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Usar el adaptador común para el detalle histórico por lote y el error de lectura de estados desconocidos. Aportar las piezas compartidas que falten sin duplicar las de consulta-pedido (tarea 3.4).' -replace '\r?\n',$nl))
        $x='Comparar filas antes y después.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Comparar filas antes y después. Para CA-20 pedir en cada paso todos los campos del escenario y contrastar la respuesta con el pedido original tras cambiar el precio y desactivar un producto. Verificar los unitarios en la base y los subtotales en la respuesta.' -replace '\r?\n',$nl))
        $x='Conectar la mutación y verificar la matriz completa y la competencia entre preparación y cancelación.'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Validar el origen con el reconocimiento común de estados y rechazar los desconocidos sin escribir. Conectar la mutación y resolver CA-20 con la fila actualizada y el adaptador compartido. Verificar cada respuesta completa, la matriz de transiciones y la competencia entre preparación y cancelación.' -replace '\r?\n',$nl))
        $x='## 6. Verificación integral'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('## 6. Integración con consulta-pedido y verificación integral' -replace '\r?\n',$nl))
        $x='6.1 Ejecutar'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('6.3 Ejecutar' -replace '\r?\n',$nl))
        $x='6.2 Ejecutar'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('6.4 Ejecutar' -replace '\r?\n',$nl))
        $x='- [ ] 6.3 Ejecutar'; if($v.Split([string[]]@($x),[StringSplitOptions]::None).Count -ne 2){throw $x}; $v=$v.Replace($x,('Estas comprobaciones pueden comenzar en cuanto estén disponibles las piezas indicadas, sin esperar a completar los demás grupos.
        
        - [ ] 6.1 RED para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Al disponer del resolver de Mesa.pedidos y del listado, repetir la integración sin dobles con dos mesas (consulta-pedido CA-17, tarea 4.3). Al disponer del adaptador, contrastar estados, errores de lectura y detalle histórico entre consulta pública, listados y mutación.
        - [ ] 6.2 GREEN para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Verificar la conexión única de Mesa.pedidos al servicio compartido (consulta-pedido tarea 4.4), el aislamiento por mesa y el uso del mismo adaptador en las tres operaciones. Confirmar los rechazos de consulta-pedido CA-15 y CA-16.
        - [ ] 6.3 Ejecutar' -replace '\r?\n',$nl))
        $files[$t]=$v
        $old=[IO.File]::ReadAllText($d)
        foreach($pattern in @('(?s)## Cuatro decisiones.*?## Permisos','(?s)## Transiciones.*?## Errores')){if([regex]::Match($old,$pattern).Value -cne [regex]::Match($files[$d],$pattern).Value){throw 'Sección alterada'}}
        $ids=[regex]::Matches($files[$a],'#### Scenario: CA-(\d+)') | ForEach-Object {$_.Groups[1].Value}
        if(($ids -join ',') -ne (1..27 -join ',')){throw 'CA'}
        foreach($phase in 'RED','GREEN'){ $lines=($files[$t] -split '\r?\n' | Where-Object {$_ -match "$phase para"}) -join ' '; $nums=[regex]::Matches($lines,'CA-(\d+)')|ForEach-Object {[int]$_.Groups[1].Value}|Sort-Object -Unique; if(($nums -join ',') -ne (1..27 -join ',')){throw $phase}; "$phase $($nums.Count)" }
        if($files[$t] -match '\[[xX]\]'){throw 'Tareas marcadas'}
        foreach($path in $files.Keys){[IO.File]::WriteAllText($path,$files[$path],$enc)}
        Get-Content -Encoding UTF8 $t | Select-String '^## |^\- \[ \] 6\.'
        "Pendientes $((Select-String -Path $t -SimpleMatch '- [ ]').Count)"
        git status -suall
        openspec validate gestion-pedidos --strict
        exit $LASTEXITCODE
    RED 27
    GREEN 27
    
    ## 1. Preparación
    ## 2. Autorización previa al listado
    ## 3. Listado real compartido
    ## 4. Autorización y validación de la mutación
    ## 5. Transiciones atómicas
    ## 6. Integración con consulta-pedido y verificación integral
    - [ ] 6.1 RED para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Al disponer del resolver de Mesa.pedidos
    y del listado, repetir la integración sin dobles con dos mesas (consulta-pedido CA-17, tarea 4.3). Al disponer del
    adaptador, contrastar estados, errores de lectura y detalle histórico entre consulta pública, listados y mutación.
    - [ ] 6.2 GREEN para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Verificar la conexión única de
    Mesa.pedidos al servicio compartido (consulta-pedido tarea 4.4), el aislamiento por mesa y el uso del mismo adaptador
    en las tres operaciones. Confirmar los rechazos de consulta-pedido CA-15 y CA-16.
    - [ ] 6.3 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 27
    criterios, las regresiones funcionales y los tipos en verde.
    - [ ] 6.4 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run
    check:security`. Comprobar la batería en verde y el cierre con ✔. Comparar con la línea de base y señalar validación,
    permisos, errores y concurrencia para revisión.
    Pendientes 18
    ?? openspec/changes/gestion-pedidos/.openspec.yaml
    ?? openspec/changes/gestion-pedidos/design.md
    ?? openspec/changes/gestion-pedidos/proposal.md
    ?? openspec/changes/gestion-pedidos/specs/gestion-pedidos/spec.md
    ?? openspec/changes/gestion-pedidos/tasks.md
    Change 'gestion-pedidos' is valid
    ✓ • 2.15s

## Activity

    $ docker compose exec app npm test | Select-Object -Last 9; exit $LASTEXITCODE
    1..25
    # tests 48
    # suites 5
    # pass 48
    # fail 0
    # cancelled 0
    # skipped 0
    # todo 0
    # duration_ms 6698.286593
    ✓ • 7.18s

## Assistant

Actualicé los cuatro artefactos de `gestion-pedidos` en la rama `feat/gestion-pedidos`.

## Resumen de modificaciones

| Ajuste | Resultado |
|---|---|
| Dependencias circulares | Ambos changes pueden iniciar TDD independientemente mediante dobles de prueba. |
| CA-20 | Verifica la respuesta completa de la mutación, incluyendo productos inactivos, cantidades e importes históricos. |
| Mapeo de estados | Adaptador compartido con `consulta-pedido`, con tratamiento común de estados desconocidos. |
| Integración | Referencias verificadas a CA-17 y las tareas 4.3 y 4.4 de `consulta-pedido`. |
| Atomicidad | Se conserva intacta la estrategia de bloqueo de fila mediante `SELECT FOR UPDATE`. |

## Nuevo orden de tareas

| Grupo | Alcance |
|---|---|
| 1 | Preparación y contratos compartidos |
| 2 | Autorización previa al listado |
| 3 | Listado real compartido |
| 4 | Autorización y validación de la mutación |
| 5 | Transiciones atómicas y respuesta completa |
| 6 | Integración con `consulta-pedido` y verificación integral |

La integración del grupo 6 puede comenzar cuando estén disponibles sus componentes, sin esperar a que ambos changes estén completamente implementados.

## Validación

```text
openspec validate gestion-pedidos --strict
Change 'gestion-pedidos' is valid
```

| Verificación | Resultado |
|---|---|
| Validación estricta | ✅ Correcta |
| Criterios conservados | ✅ 27/27 |
| Cobertura documental RED → GREEN | ✅ 27/27 |
| Decisiones originales intactas | ✅ 4/4 |
| Atomicidad preservada | ✅ |
| Tests funcionales existentes | ✅ 48/48 |
| Tareas pendientes | 18/18 |

Únicamente modifiqué [proposal.md](openspec/changes/gestion-pedidos/proposal.md), [design.md](openspec/changes/gestion-pedidos/design.md), [spec.md](openspec/changes/gestion-pedidos/specs/gestion-pedidos/spec.md) y [tasks.md](openspec/changes/gestion-pedidos/tasks.md).

No implementé código, agregué tests, marqué tareas ni hice commits. `consulta-pedido` y `decisiones.md` permanecen intactos.

**Estado: listo para revisión manual previa al PR.**
