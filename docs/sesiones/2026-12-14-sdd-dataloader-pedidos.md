# Codex conversation — Transcripción abreviada

## User

Creá el change dataloader-pedidos en la rama feat/dataloader-pedidos (TP final Cafetería Origen, GraphQL), utilizando openspec-propose.

Leé AGENTS.md, decisiones.md, openspec/config.yaml y src/graphql/schema.graphql antes de hacer nada. Revisá los servicios, los tests existentes y los changes catalogo-productos, crear-pedido, consulta-pedido, gestion-pedidos y servidor-graphql.

Alcance: funcionalidad 10 de la consigna.

Implementar DataLoader para evitar consultas N+1 al recuperar pedidos, productos y mesas.

Agrupar las lecturas mediante consultas SQL parametrizadas.

Mantener instancias y caché independientes por solicitud.

Preservar el orden y la correspondencia entre claves y resultados.

Contemplar productos repetidos, productos históricos inactivos y pedidos sin mesa.

Respetar los controles de autorización existentes.

Incorporar el test que cuenta las consultas SQL al recuperar 20 pedidos con sus productos y mesas.

Reutilizar los servicios y las lecturas por lote definidos en los changes anteriores, sin duplicar lógica.

Generá proposal.md, design.md, spec.md y tasks.md. Incluí el fragmento SDL pertinente, los casos de error, los criterios CA-N y las tareas organizadas en ciclos RED → GREEN.

Si encontrás decisiones pendientes, contradicciones o dependencias, consultame antes de resolverlas. No establezcas un límite arbitrario de consultas SQL sin justificarlo.

Validá con openspec validate dataloader-pedidos --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no instales dependencias, no modifiques otros changes ni hagas commits.

[Contenido omitido por extensión]

## Assistant

Los cinco changes previos aún tienen tareas pendientes y falta `dataloader` en package.json. ¿Aprobás documentarlos como requisitos de integración futura, sin instalarlos ni implementarlos, y limitar los loaders al grafo de pedidos, con mesas derivadas del texto y `Mesa.pedidos` agrupado por estado y límite?
- Sí, documentar esas dependencias y alcance
- Incluir también las consultas raíz por ID agrupadas con alias

¿Aprobás crear la estructura con `openspec new change dataloader-pedidos` en la rama actual `feat/dataloader-pedidos`? Te pediré aprobación para cada archivo.
- Sí, crear la estructura
- Esperar

[Contenido omitido por extensión]

## Assistant

Revisé el proyecto y los cinco changes indicados. La rama `feat/dataloader-pedidos` ya está activa.

**Queda pendiente tu aprobación manual** sobre las dependencias, el alcance y la creación de la estructura OpenSpec.

La propuesta de medición contempla tres consultas SQL justificadas para recuperar 20 pedidos con sus productos y números de mesa.

Todavía no modifiqué archivos ni ejecuté la validación.

## User

Apruebo ambas propuestas.

- Documentar las dependencias pendientes de los changes anteriores y de dataloader.
- Limitar el alcance al grafo de pedidos, sin agrupar consultas raíz por ID mediante alias.
- Derivar las mesas del dato persistido y agrupar Mesa.pedidos por estado y límite, respetando la autorización.
- Justificar el máximo de tres consultas SQL para recuperar 20 pedidos con sus ítems, productos y números de mesa.
- Definir cómo se contabilizan las consultas y excluir las ajenas al grafo de pedidos.

Creá el change dataloader-pedidos y sus cuatro artefactos.

Validá con openspec validate dataloader-pedidos --strict.

Aprobación manual para cada cambio. No implementes código, no escribas tests, no instales dependencias, no modifiques otros changes ni hagas commits.Apruebo ambas propuestas.

[Contenido omitido por extensión]

## Activity

[Contenido omitido por extensión]

        ## ADDED Requirements

        ### Requirement: Caché por solicitud
        El sistema SHALL aislar instancias y datos entre solicitudes y reutilizar cargas equivalentes dentro de cada una.

        #### Scenario: CA-1 Reutilización
        - **GIVEN** dos líneas de distintos pedidos con el mismo producto
        - **WHEN** se resuelve su ID y se vuelve a solicitar tras completar el lote en la misma solicitud
        - **THEN** se lee esa clave una sola vez y ambas líneas reciben su producto.

        #### Scenario: CA-2 Aislamiento
        - **GIVEN** una solicitud completada y un cambio posterior del nombre de un producto
        - **WHEN** la misma sesión vuelve a consultar el pedido
        - **THEN** cada solicitud tiene instancias y cachés distintas, la segunda vuelve a leer y devuelve el nombre actualizado.

        ### Requirement: Correspondencia por clave
        El sistema SHALL conservar posiciones y multiplicidad al agrupar las lecturas mediante SQL parametrizado.

        #### Scenario: CA-3 Claves desordenadas y sin filas
        - **GIVEN** claves de pedido [9, 4, 7, 9], sin líneas para 4 y con filas de 7 antes que las de 9
        - **WHEN** se recuperan los ítems en un lote
        - **THEN** una lectura con IDs ligados devuelve en orden las líneas de 9, [], las de 7 y las de 9, sin mezclar pedidos.

        #### Scenario: CA-4 Historia y repeticiones
        - **GIVEN** líneas con productos [8, 3, 8] en ese orden, cantidades distintas, 8 retirado y precios actuales modificados
        - **WHEN** la lectura histórica parametrizada devuelve primero 3 y luego 8 y se consulta también producto(id: "8")
        - **THEN** las tres líneas mantienen orden, cantidades y productos, cada subtotal usa su precio unitario guardado y el total es el persistido. El catálogo devuelve null sin errores.

        #### Scenario: CA-5 Mesa y retiro
        - **GIVEN** un pedido con mesa textual "12" y otro para retirar
        - **WHEN** se selecciona mesa { numero }
        - **THEN** se obtiene el número 12 y null respectivamente, sin SQL adicional ni carga para el retiro.

        ### Requirement: Listas por mesa
        El sistema SHALL agrupar mesas con igual estado y límite efectivos en cada tanda, respetando los filtros por mesa.

        #### Scenario: CA-6 Límite independiente
        - **GIVEN** un MOZO y varias mesas repetidas, dos con más de dos pedidos listos y otra sin coincidencias
        - **WHEN** selecciona Mesa.pedidos con LISTO y límite 2 para todas en el mismo nivel
        - **THEN** una consulta adicional con mesas, estado y límite parametrizados devuelve por mesa los dos IDs coincidentes más altos en orden descendente o [], sin incluir retiros.

        #### Scenario: CA-7 Variantes de la misma mesa
        - **GIVEN** un ADMIN y una mesa con pedidos listos y pendientes
        - **WHEN** pide mediante alias anidados listas sin argumentos, con argumentos nulos, con LISTO y límite 1, con LISTO y límite 2 y con PENDIENTE y límite 1
        - **THEN** las dos primeras comparten lectura sin filtro y límite 50. Cada combinación restante obtiene su propia lista correcta sin contaminación entre claves.

        ### Requirement: Autorización y errores
        El sistema SHALL verificar permisos en cada campo sensible antes de acceder a la caché y mantener los errores de GraphQL.

        #### Scenario: CA-8 Listado raíz protegido
        - **GIVEN** un visitante o un CLIENTE
        - **WHEN** solicita Query.pedidos
        - **THEN** data es null y extensions.code es UNAUTHENTICATED o FORBIDDEN respectivamente, sin cargar pedidos.

        #### Scenario: CA-9 Acceso anidado protegido
        - **GIVEN** un pedido público con mesa y una carga disponible para esa mesa
        - **WHEN** un visitante o CLIENTE solicita por fragmento mesa { pedidos { id } } y el ID del pedido
        - **THEN** se conserva el ID, mesa es null y extensions.code es UNAUTHENTICATED o FORBIDDEN respectivamente, sin consultar la caché ni listar la mesa.

        #### Scenario: CA-10 Privacidad de cliente
        - **GIVEN** un pedido con cliente informado y datos ya cargados
        - **WHEN** se solicita cliente desde pedido(id) con cada rol y sin sesión
        - **THEN** BARISTA, MOZO y ADMIN ven el valor. CLIENTE y visitantes reciben null sin errores.

        #### Scenario: CA-11 Argumentos inválidos
        - **GIVEN** un BARISTA
        - **WHEN** envía mesaId 21 al listado raíz o un límite 0 o 101 a cualquiera de los listados
        - **THEN** el campo inválido produce extensions.code BAD_USER_INPUT antes de cargar esa lista.

        #### Scenario: CA-12 Fallo del lote
        - **GIVEN** una falla inesperada en la lectura de productos
        - **WHEN** se solicitan los productos de Query.pedidos
        - **THEN** data es null y cada error contiene extensions.code INTERNAL_SERVER_ERROR y «Error interno.» sin SQL, entradas ni trazas.


[Contenido omitido por extensión]

## Activity

[Contenido omitido por extensión]

        ## Decisiones

        ### Ciclo de vida y claves

        Crear los DataLoader tipados en cada invocación de crearContexto. Compartirlos entre resolvers de esa solicitud y descartarlos al finalizar. Evitar instancias de módulo y caché por sesión. Mantener TypeScript estricto sin `any`. Encolar cargas hermanas antes de esperarlas para evitar que un bucle secuencial fragmente los lotes.

        | Lectura | Clave normalizada | Resultado por posición |
        | --- | --- | --- |
        | Ítems | ID de pedido | Líneas en orden de origen o lista vacía |
        | Producto histórico | ID de producto | Producto asociado, incluso inactivo |
        | Pedidos de mesa | Tupla de número, estado y límite efectivos | Lista filtrada por mesa o lista vacía |

        Usar una clave de caché por valor para la tupla. Deduplicar IDs para SQL, indexar filas y recorrer las claves originales al devolver resultados. Conservar exactamente una salida por clave. Ordenar las líneas persistidas por pedido e ID de línea para reproducir la secuencia de inserción. Una referencia de producto rota vulneraría la clave foránea y Producto!, por lo que constituye un fallo interno. Nunca desplazar las demás posiciones.

        ### Servicios y campos

        Usar los lotes de los servicios con parámetros de arreglo como `ANY($1::int[])`. Evitar consultas para conjuntos vacíos. Reutilizar datos completos que ya trae el padre. En particular, conservar las líneas de obtenerConItems y los productos de crearPedido, sin releer dentro de otra conexión. No ejecutar obtenerConItems por cada cabecera de un listado. Separar productos históricos del catálogo público y de la validación de activos de la creación. Mantener subtotal por precio unitario guardado y total persistido.

        Derivar Mesa.numero del texto de pedidos.mesa y devolver null para retiro (decisiones 12 y 23). Para Mesa.pedidos, normalizar estado nulo u omitido a ausencia de filtro y límite nulo u omitido a 50. Admitir de 1 a 100. Agrupar por estado y límite por tanda. Extender el listado común de gestión para aceptar varias mesas como texto parametrizado, reutilizando filtros y traducción de estados. Filtrar antes de numerar filas con `row_number() over (partition by mesa order by id desc)`. Aplicar el límite ligado por partición y ordenar cada salida por ID descendente. Un límite global dejaría mesas incompletas.

        ### Permisos y errores

        Ejecutar requerirRol en Query.pedidos y Mesa.pedidos antes de acceder al loader incluso ante un acierto de caché. Aplicar tieneRol en Pedido.cliente en cada recorrido. Admitir BARISTA, MOZO y ADMIN. El resto recibe cliente null sin error. Conservar pedido(id) público y null sin error por ausencia o ID fuera de dominio tras la coerción.

        | Caso | extensions.code | Mensaje de formatError |
        | --- | --- | --- |
        | Lista sin sesión | UNAUTHENTICATED | Necesitás iniciar sesión. |
        | Lista con CLIENTE | FORBIDDEN | No tenés permisos para esta operación. |
        | Mesa de entrada fuera de 1 a 20, límite inválido o coerción inválida | BAD_USER_INPUT | Los datos enviados no son válidos. |
        | Fallo imprevisto de lectura | INTERNAL_SERVER_ERROR | Error interno. |

        Respetar la nulabilidad. Un error en Mesa.pedidos alcanza mesa y uno en Query.pedidos alcanza data. Excluir SQL, trazas y datos de entrada.

        ## Medición de CA-13

        ```graphql
        query MedirPedidos {
          pedidos(limit: 20) {
            id
            items { cantidad subtotal producto { id nombre } }
            mesa { numero }
          }
        }
        ```

        Preparar los 20 pedidos más recientes y autenticar antes de medir. Ejecutar una solicitud HTTP real a /graphql en serie y comparar la respuesta completa con los datos preparados. Reutilizar el aislamiento y limpieza de tests/helpers.ts. Las pruebas REST de pedidos y las unitarias de autorización por sí solas no recorren este grafo.

        Instrumentar en la prueba un único nivel de ejecución de pg, por ejemplo Client.query para los clientes del pool, incluyendo las llamadas que pasan por db.query. Comprobar la instrumentación con una lectura conocida y reiniciar el contador. Activarlo justo antes de la solicitud y detenerlo al recibir la respuesta. Restaurar siempre el método en la limpieza, incluso si falla la prueba.

        Contar cada ejecución de una sentencia del grafo, aunque repita texto o parámetros. Contar un JOIN una vez. Evitar sumar de nuevo la delegación de db.query a pool.query. Registrar todas las ejecuciones de la solicitud y descontar únicamente las identificadas como ajenas, como sesión o inicialización de conexión. Incluir toda lectura auxiliar del grafo. Dejar preparación, control, login y limpieza fuera de la ventana. Rechazar un contador en cero.

        El listado requiere una lectura de cabeceras que ya incluye mesa, una de líneas para todos los pedidos y una de productos para todos los IDs distintos. De allí surge el máximo de tres. Una combinación de lecturas puede reducirlo. La selección adicional Mesa.pedidos se verifica en CA-6 y CA-7 por separado.


[Contenido omitido por extensión]

## Assistant

Creé el change **`dataloader-pedidos`** en la rama `feat/dataloader-pedidos` mediante `openspec-propose`.

### Artefactos generados

- [proposal.md](../../openspec/changes/dataloader-pedidos/proposal.md)
- [design.md](../../openspec/changes/dataloader-pedidos/design.md)
- [spec.md](../../openspec/changes/dataloader-pedidos/specs/dataloader-pedidos/spec.md)
- [tasks.md](../../openspec/changes/dataloader-pedidos/tasks.md)

Incluyen el SDL pertinente, 13 criterios de aceptación, ciclos RED → GREEN, dependencias pendientes y controles de autorización y errores.

El máximo de tres consultas SQL queda justificado por las lecturas de cabeceras, ítems y productos. También se documentan la instrumentación y las exclusiones del conteo.

### Validación

```text
Change 'dataloader-pedidos' is valid
Progress: 4/4 artifacts complete
```

✅ Validación estricta superada.

No implementé código, escribí tests, instalé dependencias, modifiqué otros changes ni realicé commits.

**El change queda listo para revisión y aprobación manual.**

## User

Retomá el change dataloader-pedidos en la rama feat/dataloader-pedidos.

Revisé los cuatro artefactos. Antes del PR, ajustá lo siguiente:

Incorporá CA-14 para verificar la invalidación de las entradas de caché afectadas después de una mutación confirmada dentro de la misma solicitud. Incluí su ciclo RED → GREEN.

Ampliá CA-12 para contemplar referencias de productos inexistentes, preservando la correspondencia entre claves y resultados y devolviendo errores saneados.

Incorporá npm run typecheck a la verificación final.

Aclarar qué dependencias bloquean las pruebas de integración y cuáles permiten iniciar pruebas unitarias independientes.

Conservá los 13 criterios originales, el alcance aprobado y el máximo justificado de tres consultas SQL para CA-13.

Validá con openspec validate dataloader-pedidos --strict.

Aprobación manual para cada cambio. Modificá únicamente los artefactos del change. No implementes código, no escribas tests, no instales dependencias, no marques tareas ni hagas commits.

[Contenido omitido por extensión]

## Activity

[Contenido omitido por extensión]

        #### Scenario: CA-14 Invalidación tras confirmar una mutación
        - **GIVEN** un BARISTA y dos pedidos PENDIENTE de la misma mesa
        - **WHEN** en una sola solicitud ejecuta en serie dos campos de mutación con alias que cambian cada pedido a EN_PREPARACION y solicitan en ambas respuestas los pedidos de la mesa sin filtro y por cada estado con los mismos límites
        - **THEN** la primera respuesta muestra solo el primer cambio. Tras confirmar la segunda escritura y antes de resolver sus campos, se invalidan las entradas afectadas. La segunda lectura refleja ambos cambios en las listas generales y filtradas, respetando orden y límites sin reutilizar resultados obsoletos.

[Contenido omitido por extensión]

        ## Invalidación dentro de la solicitud (CA-14)

        Después de confirmar la escritura y antes de resolver los campos de respuesta, invalidar en el contexto actual las listas de la mesa afectada para todos los límites almacenados, sin filtro y con los estados anterior y nuevo que correspondan. Incluir listas vacías porque puede cambiar su composición. Al crear un pedido con mesa, considerar el estado inicial. No publicar cambios sin confirmar ni alterar la respuesta anterior.

        Para la prueba usar una mesa con solo dos pedidos pendientes. Ejecutar cambiarEstadoPedido primero sin alias y después con un alias. En cada selección de mesa usar pedidos sin filtro y dos alias para PENDIENTE y EN_PREPARACION, todos con límite 2. Son cinco alias en total (decisión 36). Comparar IDs y estados y observar que las claves afectadas se vuelven a cargar después de confirmar. El máximo de CA-13 corresponde exclusivamente al listado original.

[Contenido omitido por extensión]

## Assistant

Actualicé el change **`dataloader-pedidos`** en `feat/dataloader-pedidos`.

| Artefacto | Ajustes |
|---|---|
| [spec.md](../../openspec/changes/dataloader-pedidos/specs/dataloader-pedidos/spec.md) | CA-12 ampliado y CA-14 incorporado. |
| [design.md](../../openspec/changes/dataloader-pedidos/design.md) | Invalidación de caché, errores saneados y dependencias de pruebas unitarias e integración. |
| [tasks.md](../../openspec/changes/dataloader-pedidos/tasks.md) | Ciclo RED → GREEN de CA-14, ampliación de CA-12 y verificación con `npm run typecheck`. |

Conservé `proposal.md`, el alcance aprobado y el máximo de tres consultas SQL de CA-13.

**Validación estricta exitosa.**

```text
Change 'dataloader-pedidos' is valid
```

- 14 criterios de aceptación.
- 15 tareas pendientes, ninguna marcada.
- Sin cambios de código, tests, dependencias ni commits.

El change queda listo para revisión previa al PR.
