# Carrito y pedidos públicos

## Purpose

Permitir que cualquier visitante prepare, envíe y siga un pedido sin sesión, conservando sus datos hasta recibir una confirmación válida.

## ADDED Requirements

### Requirement: Carrito persistente

La pantalla SHALL conservar el carrito en `origen.carrito`, agrupar productos por identidad y permitir recuperar renglones sin enviar datos inválidos.

#### Scenario: CA-1 Recarga
- **GIVEN** un carrito válido guardado con ID, nombre, precio y cantidad
- **WHEN** se recarga la página
- **THEN** se recuperan los renglones, cantidades, subtotales y total estimado en pesos

#### Scenario: CA-2 Identidad compatible
- **GIVEN** un producto persistido como 5 y la tarjeta con ID "5", o a la inversa
- **WHEN** se agrega el mismo producto por debajo del máximo y se recarga
- **THEN** queda un solo renglón con una unidad adicional y los demás ítems intactos

#### Scenario: CA-3 Editar y quitar
- **GIVEN** varios productos válidos
- **WHEN** se incrementa, decrementa o quita un ítem
- **THEN** se actualizan vista, estimación y persistencia. Decrementar desde uno elimina la línea y al quitar la última se muestra el carrito vacío con total cero

#### Scenario: CA-4 Máximo por línea
- **GIVEN** un producto con 20 unidades
- **WHEN** se pulsa incrementar o Agregar en el catálogo
- **THEN** la cantidad sigue en 20, el límite es visible y los demás ítems se conservan

#### Scenario: CA-5 Máximo de renglones
- **GIVEN** 20 productos diferentes, uno con menos de 20 unidades
- **WHEN** se intenta agregar otro producto y luego incrementar el existente
- **THEN** se impide la línea 21 y se permite el incremento válido

#### Scenario: CA-6 Almacenamiento inválido o inaccesible
- **GIVEN** un carrito vacío, líneas dañadas o duplicadas, precios inválidos, JSON ilegible, una raíz que no es lista o un fallo de lectura o escritura
- **WHEN** se recupera o edita el carrito y se intenta guardar o enviar
- **THEN** se conservan los productos recuperables y se señalan los errores. Los duplicados por ID numérico o textual se resuelven mediante edición y eliminación explícita, sin descarte silencioso ni fusiones que excedan 20 unidades. Se bloquea el envío mientras haya duplicados, datos inválidos o carrito vacío. Nunca se envía solo una parte. Solo se estiman importes con precios numéricos finitos no negativos, sin convertir cadenas. El contenido ilegible requiere descarte explícito antes de sobrescribirlo. Si el almacenamiento es inaccesible o falla la escritura, se avisa y se conserva el estado en memoria

### Requirement: Validación antes de enviar

La pantalla MUST volver a validar el carrito completo y el formulario antes de cada mutación, aunque se hayan eludido los controles. Un fallo local conserva los datos, informa el motivo y evita llamar al cliente, sin inventar un código GraphQL.

#### Scenario: CA-7 Renglones y cantidades
- **GIVEN** carritos recuperados con 0, 1, 20 o 21 líneas y cantidades de prueba 0, 1, 20, 21, 1.5 o "2"
- **WHEN** se intenta enviar directamente el formulario
- **THEN** solo pasan entre 1 y 20 líneas con cantidades numéricas enteras de 1 a 20 por línea. Se aceptan 20 líneas de 20 unidades

#### Scenario: CA-8 IDs estrictos
- **GIVEN** IDs persistidos numéricos o textuales
- **WHEN** se validan antes de construir las variables
- **THEN** solo se admiten números enteros seguros o cadenas decimales canónicas de 1 a 2147483647. Se envían como texto. Se rechazan booleanos, nulos, vacíos, espacios incluso exteriores, signos, ceros iniciales en texto, fracciones, cadenas como "1.0" o "1e2" y valores fuera de rango

#### Scenario: CA-9 Mesa
- **GIVEN** un carrito válido
- **WHEN** se informa mesa 1, 20, 0, 21, una fracción o texto no numérico
- **THEN** solo los enteros de 1 a 20 pasan como `mesaId` numérico sin truncar

#### Scenario: CA-10 Nombre opcional
- **GIVEN** un carrito válido
- **WHEN** se ingresa nombre vacío, solo espacios o texto de 1, 100 o 101 caracteres tras quitar espacios exteriores
- **THEN** se omite el nombre vacío, se envían de 1 a 100 caracteres normalizados como `cliente` y se impide superar 100

#### Scenario: CA-11 Retiro por barra
- **GIVEN** un visitante sin sesión con carrito válido
- **WHEN** deja la mesa vacía con o sin nombre
- **THEN** se informa que el pedido es para retirar por barra y se omite `mesaId`

### Requirement: Creación pública

La pantalla SHALL ejecutar una sola mutación nombrada mediante el cliente compartido, con variables separadas y sin exigir autenticación. MUST impedir envíos concurrentes en la misma pantalla.

#### Scenario: CA-12 Transporte GraphQL
- **GIVEN** un carrito y formulario válidos
- **WHEN** se envía el pedido
- **THEN** se invoca una vez `globalThis.consultar` con la constante `CrearPedido`, `$input: NuevoPedidoInput!` y variables separadas. Se pide solo `crearPedido { id estado total mesa { numero } }` sin POST REST de pedidos ni `fetch` directo

#### Scenario: CA-13 Entrada mínima
- **GIVEN** productos con nombres y precios locales y un nombre de cliente con comillas
- **WHEN** se inspeccionan las variables
- **THEN** `input` contiene solo `items` y los opcionales presentes. Cada ítem lleva solo `productoId` y `cantidad`. No se envían importes, estado ni rol y el documento permanece constante

#### Scenario: CA-14 Cuatro combinaciones públicas
- **GIVEN** un visitante sin sesión
- **WHEN** se envían por separado pedidos con ambos opcionales, solo mesa, solo nombre o ninguno
- **THEN** cada caso válido ejecuta la mutación sin iniciar sesión ni consultar `yo`

#### Scenario: CA-15 Envío pendiente
- **GIVEN** una creación en curso
- **WHEN** se repite el envío por clic o Enter y se intenta modificar el formulario o carrito incluso desde el catálogo
- **THEN** se indica el envío, se mantienen los valores enviados y existe una sola mutación. Al finalizar se restauran los controles según el estado resultante

### Requirement: Confirmación, errores y seguridad

La pantalla MUST limpiar únicamente tras recibir `crearPedido` con `id` textual decimal canónico entre 1 y 2147483647, `estado` igual a `PENDIENTE`, `total` numérico entero de 0 a 2147483647 y `mesa` explícita. Para retiro debe ser null y para servicio en mesa un objeto con `numero` entero de 1 a 20 igual al enviado. Un rechazo o confirmación inválida MUST conservar carrito, persistencia y formulario.

#### Scenario: CA-16 Confirmación con mesa
- **GIVEN** un pedido con mesa y una estimación local diferente del total real
- **WHEN** llega una confirmación válida
- **THEN** se muestran ID, estado, mesa y total del servidor en ARS, se conserva el ID para seguimiento, se vacía el carrito en memoria y se limpia la persistencia si está disponible, se restablecen formulario y resumen a cero y la confirmación permanece visible. Si falla la limpieza de `localStorage`, se mantiene la confirmación y el carrito en memoria queda vacío. Se advierte que los ítems anteriores podrían reaparecer al recargar sin indicar rechazo ni reenviar el pedido

#### Scenario: CA-17 Confirmación de retiro
- **GIVEN** un pedido sin mesa
- **WHEN** llega una confirmación válida con `mesa: null`
- **THEN** se muestran retiro por barra, ID, estado y total confirmado en ARS. Se mantiene el ID para seguimiento, se vacía el carrito en memoria y se limpia la persistencia si está disponible y se restablecen formulario y resumen a cero sin borrar la confirmación. Si falla la limpieza de `localStorage`, se mantiene la confirmación y el carrito en memoria queda vacío. Se advierte que los ítems anteriores podrían reaparecer al recargar sin indicar rechazo ni reenviar el pedido

#### Scenario: CA-18 Rechazo GraphQL
- **GIVEN** un carrito y un formulario preparados
- **WHEN** el cliente rechaza con `extensions.code` igual a `BAD_USER_INPUT` por producto inexistente o inactivo, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR` u otro código esperado
- **THEN** se muestra el mensaje público con `textContent`, se conservan datos y cantidades y se habilita la corrección. Si el resultado es incierto se aplica además CA-19

#### Scenario: CA-19 Creación incierta
- **GIVEN** una mutación enviada
- **WHEN** falla la red, hay respuesta local inválida, error interno, datos parciales rechazados o falta o es inválido cualquier campo de confirmación, incluida una mesa distinta
- **THEN** se mantienen carrito, persistencia y formulario, se desbloquean controles y se advierte «No pudimos confirmar el pedido. Si volvés a enviarlo, podrías duplicarlo.». No se reintenta automáticamente ni se anuncia éxito

#### Scenario: CA-20 Texto seguro
- **GIVEN** nombres, valores guardados o mensajes públicos con caracteres de marcado
- **WHEN** se muestran carrito, avisos, confirmación o seguimiento
- **THEN** se utiliza `textContent` o nodos de texto, sin crear HTML desde esos datos ni mostrar excepciones completas, SQL o trazas

### Requirement: Seguimiento público manual

La pantalla SHALL consultar por ID sin sesión, mostrar los importes históricos y aplicar únicamente la respuesta vigente. MUST excluir datos privados y preservar el carrito.

#### Scenario: CA-21 Consulta mínima
- **GIVEN** un ID válido de la confirmación o ingresado manualmente sin sesión
- **WHEN** se solicita el seguimiento
- **THEN** se invoca `ConsultarPedido` con `$id: ID!` como texto separado. Solo se pide `pedido { id estado mesa { numero } items { producto { nombre } cantidad subtotal } total }`. Se excluyen `cliente` y `Mesa.pedidos`

#### Scenario: CA-22 Estado e importes originales
- **GIVEN** pedidos en los cinco estados, con mesa o retiro y líneas repetidas o productos retirados
- **WHEN** se presenta el detalle
- **THEN** se identifica el pedido, se muestra Pendiente, En preparación, Listo, Entregado o Cancelado, mesa o retiro y cada nombre, cantidad y subtotal en orden. Se usa el total histórico sin recalcular con precios actuales

#### Scenario: CA-23 ID inválido o pedido inexistente
- **GIVEN** un seguimiento previo y un nuevo ID
- **WHEN** el ID incumple CA-8 o la consulta vigente devuelve `pedido: null` sin errores
- **THEN** un ID inválido genera un aviso local sin consulta. Para null se muestra «No encontramos ese pedido.» y se retira el detalle anterior sin inventar `NOT_FOUND`

#### Scenario: CA-24 Actualización y respuestas obsoletas
- **GIVEN** un último detalle válido y consultas consecutivas, incluso para el mismo ID, o una consulta pendiente al editar el ID o completarlo tras crear un pedido
- **WHEN** llegan en distinto orden detalles válidos, incompletos, inválidos o de otro ID, null, errores locales o rechazos con `extensions.code` igual a `BAD_USER_INPUT`, `TOO_MANY_REQUESTS` o `INTERNAL_SERVER_ERROR`
- **THEN** editar o completar el ID invalida la consulta pendiente sin iniciar otra. Se ignoran respuestas y errores obsoletos sin alterar detalle, aviso ni carga. Solo un detalle vigente válido del ID solicitado reemplaza al anterior. Para `pedido: null` vigente rige CA-23. Ante un rechazo o detalle incompleto, inválido o de otro ID, se muestra un aviso seguro con `textContent` y se conservan el ID ingresado y el último detalle válido identificado por su propio número. El carrito no cambia
