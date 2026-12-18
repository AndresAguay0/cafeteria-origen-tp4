# Catálogo público

## Purpose

Permitir que cualquier visitante consulte y filtre el menú, vea precios finales y agregue productos al carrito sin perder resultados válidos ante un error.

## ADDED Requirements

### Requirement: Consulta pública

El menú SHALL usar exclusivamente el cliente compartido para consultar productos mediante una operación constante y nombrada.

#### Scenario: CA-1 Carga inicial
- **GIVEN** un visitante sin sesión y sin filtros
- **WHEN** abre el menú
- **THEN** se invoca una sola vez `globalThis.consultar` con `ObtenerCatalogo` y variables vacías, sin llamadas REST del catálogo ni `fetch` directo

#### Scenario: CA-2 Selección mínima
- **GIVEN** la carga inicial o cualquier actualización
- **WHEN** se inspecciona la operación enviada
- **THEN** solo consulta `productos` con `id`, `nombre`, `tipo`, `tamanio`, `variedad { nombre }`, `descripcion` y `precio`. Omite `limit` para usar 50 por defecto

### Requirement: Filtros combinables

El menú MUST enviar únicamente los filtros activos mediante variables, sin interpolar entradas en el documento.

#### Scenario: CA-3 Tipo
- **GIVEN** los botones Espresso, Filtrado y Pastelería
- **WHEN** se selecciona cada uno por separado
- **THEN** `filtro.tipo` vale respectivamente `EXPRESO`, `FILTRADO` y `PASTELERIA`

#### Scenario: CA-4 Origen
- **GIVEN** el selector estático con Colombia, Etiopía y Brasil
- **WHEN** se selecciona cada origen
- **THEN** `filtro.origen` conserva el nombre exacto, incluidas las tildes, sin consultar `variedades`

#### Scenario: CA-5 Texto
- **GIVEN** una búsqueda con comillas y llaves
- **WHEN** se envía la búsqueda
- **THEN** el texto íntegro viaja solo en `filtro.texto` y el documento coincide con el inicial

#### Scenario: CA-6 Combinación y limpieza
- **GIVEN** Espresso, Brasil y el texto «café» activos
- **WHEN** se consulta y luego se elige Todo, Todos los orígenes y se borra el texto sucesivamente
- **THEN** la primera consulta combina los tres filtros, cada limpieza omite solo el campo vaciado y al final se omite `filtro` completo

### Requirement: Presentación del resultado

El menú SHALL respetar el orden recibido y presentar el precio calculado por el servidor y la cantidad visible.

#### Scenario: CA-7 Tarjetas y campos opcionales
- **GIVEN** una lista ordenada con café y pastelería, incluyendo campos opcionales nulos
- **WHEN** se muestran las tarjetas
- **THEN** se respeta el orden y cada tarjeta muestra nombre, tipo legible y botón Agregar. Se muestran el tamaño (`tamanio`), el origen (`variedad.nombre`) y la descripción (`descripcion`) cuando están disponibles. Cada campo nulo se omite por separado, sin etiquetas vacías ni textos `null` o `undefined`

#### Scenario: CA-8 Precio final
- **GIVEN** un producto con `precio` igual a 7360
- **WHEN** se presenta su importe
- **THEN** se formatean 7360 pesos en ARS con configuración `es-AR` sin recalcular el precio

#### Scenario: CA-9 Resumen
- **GIVEN** una búsqueda de «café» que devuelve 50 productos
- **WHEN** se actualiza el resumen
- **THEN** se muestran el texto de esa consulta y 50 como cantidad visible sin afirmar que sea el total disponible

#### Scenario: CA-10 Sin coincidencias
- **GIVEN** una grilla con productos
- **WHEN** la consulta vigente devuelve `productos: []`
- **THEN** se reemplazan las tarjetas por «No encontramos productos con esos filtros.», el contador indica cero y no hay error

### Requirement: Contenido seguro y recuperación

La pantalla MUST mostrar datos, búsquedas y mensajes como texto, conservar el último resultado válido ante rechazos y retirar el aviso al recuperarse.

#### Scenario: CA-11 Texto seguro
- **GIVEN** productos y una búsqueda con caracteres de marcado HTML
- **WHEN** se presentan las tarjetas y el resumen
- **THEN** el contenido se ve literalmente sin generar elementos HTML a partir de los valores recibidos

#### Scenario: CA-12 Fallo inicial
- **GIVEN** el menú en carga sin resultados previos
- **WHEN** `consultar` rechaza con `extensions.code` igual a `TOO_MANY_REQUESTS` o con un error de red sin código
- **THEN** se retira el indicador de carga y se muestra `error.message` mediante `textContent` sin simular una lista vacía

#### Scenario: CA-13 Fallo posterior y recuperación
- **GIVEN** resultados válidos y un carrito con productos
- **WHEN** una consulta vigente falla con `extensions.code` igual a `BAD_USER_INPUT`, un rechazo por datos parciales con `FORBIDDEN` o un fallo local sin código
- **THEN** se muestra el mensaje con `textContent`, se mantienen las tarjetas, el resumen anterior, los filtros actuales y el carrito. El siguiente éxito retira el aviso y actualiza los resultados

### Requirement: Interacciones del menú

El menú SHALL esperar 250 ms al escribir y consultar de inmediato al cambiar el tipo o el origen. MUST aceptar solo resultados vigentes y conservar la identidad y persistencia del carrito durante la transición de pedidos.

#### Scenario: CA-14 Escritura rápida y cambio de filtro durante la espera
- **GIVEN** varias entradas de texto separadas por menos de 250 ms y filtros de tipo y origen activos
- **WHEN** se deja vencer la espera o, en casos separados, se cambia el tipo o el origen antes de los 250 ms y luego se supera el vencimiento original
- **THEN** si solo se escribe, a los 249 ms desde la última entrada no hay consulta nueva y a los 250 ms hay una con el texto final. Si cambia el tipo o el origen, se cancela el temporizador y se consulta una sola vez de inmediato con los tres valores vigentes. Al vencer el plazo original no se repite la consulta

#### Scenario: CA-15 Respuestas obsoletas
- **GIVEN** una solicitud pendiente y un cambio posterior de filtros
- **WHEN** la solicitud anterior devuelve datos o rechaza con `extensions.code` igual a `BAD_USER_INPUT` durante la espera o después del nuevo resultado
- **THEN** se ignora la respuesta antigua sin alterar grilla, resumen, aviso ni productos disponibles para agregar

#### Scenario: CA-16 Agregar productos, conservar su identidad y persistir el carrito
- **GIVEN** una tarjeta con ID `"5"` tras cargar o filtrar y un carrito en `origen.carrito` con otros ítems y, según el caso, sin ese producto o con su ID como `5` o `"5"`
- **WHEN** se pulsa Agregar y se recarga la página
- **THEN** Agregar no genera otra consulta. Si el producto es nuevo se guarda su ID, nombre, precio y cantidad 1. Si ya existe una línea válida equivalente, se incrementa una sola línea sin duplicarla, respetando los límites del carrito. Un ID numérico válido y su representación decimal canónica textual identifican el mismo producto. Al recargar se conservan las cantidades y los demás ítems. Los datos inválidos y los duplicados recuperados requieren resolución explícita conforme a `frontend-carrito-pedidos`.

Mientras siga activo el POST a `/api/pedidos`, se conservan `mesa`, `cliente` e `items` con `productoId` numérico entero seguro positivo y `cantidad`. El límite SERIAL de 2147483647 y el envío de IDs como texto entran en vigor únicamente al sustituir el POST por `CrearPedido` en `frontend-carrito-pedidos`. En ambas etapas, un ID inválido para el contrato vigente bloquea el envío completo y conserva el carrito.
