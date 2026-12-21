# Lecturas del grafo de pedidos

## Purpose

Recuperar pedidos y sus relaciones con consultas agrupadas, manteniendo los datos históricos y la privacidad de cada solicitud.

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

#### Scenario: CA-14 Invalidación tras confirmar una mutación
- **GIVEN** un BARISTA y dos pedidos PENDIENTE de la misma mesa
- **WHEN** en una sola solicitud ejecuta en serie dos campos de mutación con alias que cambian cada pedido a EN_PREPARACION y solicitan en ambas respuestas los pedidos de la mesa sin filtro y por cada estado con los mismos límites
- **THEN** la primera respuesta muestra solo el primer cambio. Tras confirmar la segunda escritura y antes de resolver sus campos, se invalidan las entradas afectadas. La segunda lectura refleja ambos cambios en las listas generales y filtradas, respetando orden y límites sin reutilizar resultados obsoletos.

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

#### Scenario: CA-12 Fallo del lote o referencia inexistente
- **GIVEN** una falla inesperada en la lectura de productos o un lote de claves [8, 3, 5] donde solo existen 5 y 8
- **WHEN** se solicitan los productos de Query.pedidos
- **THEN** ante la referencia inexistente el lote conserva [producto 8, error, producto 5] sin desplazar resultados. En ambos casos data es null y cada error contiene extensions.code INTERNAL_SERVER_ERROR y «Error interno.» sin SQL, entradas ni trazas.

### Requirement: Costo del listado
El sistema SHALL recuperar 20 pedidos con ítems, productos y números de mesa en un máximo de tres sentencias SQL del grafo.

#### Scenario: CA-13 Conteo de consultas para 20 pedidos
- **GIVEN** un BARISTA, caché inicial vacía y 20 pedidos identificables con varias líneas, productos distintos, repetidos e inactivos, mesas diversas y retiros
- **WHEN** consulta pedidos(limit: 20) con IDs, cantidades, subtotales, productos con ID y nombre, y mesa con número
- **THEN** recibe sin errores los 20 pedidos correctos en orden descendente con todas sus relaciones. Se cuentan de una a tres ejecuciones SQL del grafo, incluidas repeticiones, excluyendo preparación, sesión, infraestructura y limpieza. Basta una lectura de cabeceras, una de ítems y una de productos.
