# Diseño del carrito y los pedidos públicos

## Contexto y límites

En el TP4, `app.js` recupera JSON desde el navegador y envía `mesa`, `cliente` e `items` por REST. El formulario usa `novalidate` y marca ambos campos obligatorios. El nuevo flujo permite retiro sin sesión y distingue un total estimado de una compra confirmada. La pantalla consume `globalThis.consultar` y mantiene privadas sus funciones auxiliares. El servidor conserva Zod, permisos, persistencia, cálculo de precios y validación de productos.

## Contrato y decisiones

Extracto de `src/graphql/schema.graphql` sin cambios al SDL:

```graphql
input ItemPedidoInput {
  productoId: ID!
  cantidad: Int!
}
input NuevoPedidoInput {
  mesaId: Int
  cliente: String
  items: [ItemPedidoInput!]!
}
type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
}
type Query {
  pedido(id: ID!): Pedido
}
```

Las constantes de la pantalla serán `CrearPedido` y `ConsultarPedido` con las selecciones de CA-12 y CA-21. Enviar datos solo por variables. No consultar `yo`, pedir detalles REST ni agregar llamadas por producto. El seguimiento no requiere autenticación (consigna, págs. 4, 6, 8 y 9).

### Persistencia y corrección (CA-1 a CA-6)

- Conservar el arreglo de `origen.carrito` con `id`, `nombre`, `precio` y `cantidad`. No persistir mesa, cliente, sesión, respuestas ni historial. Comparar IDs válidos por su representación decimal y agrupar al agregar. Mantener los controles de quitar y decrementar hasta eliminar.
- Distinguir clave ausente (carrito vacío), almacenamiento inaccesible (avisar y trabajar en memoria) y contenido ilegible o raíz incorrecta (advertir, bloquear el envío y evitar sobrescribir hasta descarte explícito). Un fallo de escritura se informa sin perder el estado en memoria.
- Revisar cada línea independientemente. Mostrar las válidas y señalar las inválidas sin descartarlas, truncar la lista ni enviar solo una parte. Permitir ajustar cantidades o quitar y volver a elegir el producto si faltan identidad, nombre o precio utilizables. Impedir el envío hasta corregir o quitar todas las entradas inválidas.
- Al recuperar IDs equivalentes como 5 y "5", señalar todas las líneas repetidas y conservar sus cantidades. Permitir editar cantidades y quitar explícitamente las repeticiones hasta dejar una sola línea por producto. No fusionar automáticamente ni recortar a 20 una suma mayor. Bloquear el envío mientras haya duplicados, aunque sumen 20 o menos.
- Para estimar, exigir que cada precio sea un número finito mayor o igual a cero. No convertir cadenas ni sustituir importes inválidos por cero. Si un precio es inválido, señalar la línea y omitir su subtotal y el total general para evitar presentar una suma parcial. Si falla la escritura en `localStorage`, conservar la edición en memoria y avisar que no se pudo guardar.
- El precio del catálogo permite estimar subtotales y total en ARS. No reproducir `calcularPrecio`. La confirmación del servidor prevalece aunque el precio haya cambiado.

### Validación y variables (CA-7 a CA-14)

Justo antes de invocar la mutación, verificar de nuevo el arreglo completo (1 a 20 líneas) y cada cantidad (número entero de 1 a 20, sin convertir cadenas). Los límites son independientes. No inferir disponibilidad de los filtros del menú. A valida existencia y actividad y admite renglones repetidos en la API. La interfaz evita crearlos al agregar.

Validar el tipo antes de cualquier conversión. Para producto y seguimiento, aceptar un entero numérico seguro positivo en rango o texto íntegro formado por un primer dígito ASCII de 1 a 9 seguido únicamente de dígitos ASCII. Máximo 2147483647 por el dominio SERIAL acordado con A. No recortar espacios, aceptar signos, truncar decimales ni interpretar exponentes. Transmitir como texto decimal. Tras interpretar JSON, un número como 1e2 ya es indistinguible de 100. La prohibición de notación científica se verifica sobre entradas textuales originales. Los números recuperados se validan por su valor y tipo.

Mesa vacía significa retiro. Si se informa, validar dígitos completos y rango 1 a 20 y enviar un entero. Recortar espacios exteriores del nombre, omitirlo si queda vacío y limitarlo a 100 caracteres si se informa. Adaptar etiquetas y restricciones heredadas del HTML. Los avisos locales no llevan códigos GraphQL (decisiones 18, 22 y 23).

### Envío y resultado (CA-15 a CA-20)

Capturar los datos válidos y bloquear el envío antes de esperar la respuesta. Durante la operación, proteger también los eventos de teclado, formulario, edición y Agregar, incluso si el catálogo se vuelve a dibujar. Restaurar controles en todas las salidas. Esto evita simultaneidad en la pantalla, sin garantizar idempotencia entre pestañas o reintentos.

Verificar el objeto `crearPedido` resuelto, sin convertir tipos. Exigir los cuatro campos definidos en el requisito de confirmación. Se adopta un total entero no negativo dentro del rango de Int, incluido cero. Una mesa ausente es distinta de una mesa explícitamente nula. Comparar el número con la mesa enviada. Conservar la confirmación fuera del formulario, completar el ID de seguimiento sin disparar la consulta y limpiar memoria, almacenamiento, resumen y formulario tanto en mesa como en retiro.

Si falla la limpieza de `localStorage` después de una confirmación válida, tanto en mesa como en retiro, mantener la confirmación y el ID para seguimiento, vaciar el carrito en memoria y restablecer formulario y resumen. Advertir por separado que el carrito anterior podría reaparecer al recargar. La creación está confirmada. No tratarla como rechazo o resultado incierto ni reenviarla.

Conservar el mensaje público del cliente usando `textContent` (decisiones 30, 31 y 34). No mostrar el objeto recibido, trazas ni SQL. El contrato compartido oculta los datos parciales. Para no depender de señales ausentes, añadir el aviso de CA-19 a los rechazos posteriores al envío cuando no se pueda asegurar que la operación se descartó. Ante duda, advertir también junto al mensaje GraphQL. Una validación local previa nunca implica riesgo de duplicación. No reintentar automáticamente ni inventar un ID.

### Seguimiento manual (CA-21 a CA-24)

Mostrar número, mesa o retiro, los cinco estados de la decisión 14 y cada línea histórica con su subtotal en ARS. Conservar orden y repeticiones aunque el producto esté inactivo. Excluir `Pedido.cliente`, `Mesa.pedidos` y precios actuales (decisiones 2 y 28).

Asignar una versión a cada intención de consulta, aun para el mismo ID. Invalidar la anterior al cambiar el ID o completar uno nuevo tras confirmar. Solo la versión vigente puede actualizar detalle, mensajes y carga, incluso al finalizar con error. Si cambia el ID, mantener cualquier detalle anterior claramente identificado por su número. Sin sondeo periódico.

Al editar el ID o completarlo después de crear un pedido, invalidar la consulta pendiente y retirar su indicador de carga sin iniciar otra consulta. Comprobar la vigencia antes de procesar datos, validar el detalle, mostrar errores o finalizar la carga. Una respuesta obsoleta tampoco puede borrar el indicador de una consulta más reciente.

Para la consulta vigente, distinguir `pedido: null` (CA-23) de un campo ausente. Verificar que el objeto tenga el ID textual solicitado, un estado reconocido, mesa explícita (null o número de mesa válido en `mesa.numero`), total entero no negativo y una lista de ítems con nombre de producto textual, cantidad entera positiva y subtotal entero no negativo. No convertir tipos ni recalcular los importes. Si el detalle está incompleto, es inválido o corresponde a otro ID, mostrar «No se pudo validar el detalle del pedido.» mediante `textContent`. Ante rechazo, incluido `INTERNAL_SERVER_ERROR`, mostrar el mensaje público del cliente. En ambos casos conservar el ID ingresado y el último detalle válido con su propio número, si existe.

**Pendiente con A.** La tabla general de la consigna (pág. 5) menciona `NOT_FOUND`. El contrato integrado de `consulta-pedido` CA-4 y CA-5 devuelve `pedido: null` sin errores para ausencia o ID fuera de dominio. Aplicar CA-23 para null y validar el ID localmente. Si llega un rechazo real con `extensions.code` igual a `NOT_FOUND`, tratarlo como error público y no convertirlo en null. Acordar con A la justificación en la documentación de entrega.

## Transición formal de CA-16 de frontend-catalogo

1. Durante la etapa REST sigue vigente el CA-16 del catálogo. Este cambio no modifica sus archivos ni autoriza alterar sus pruebas.
2. Antes del ciclo de sustitución, presentar a revisión del equipo un ajuste SDD separado en commit `spec:` propio. Si el cambio original sigue activo, proponer su actualización formal. Si está archivado, proponer un delta de modificación del requisito completo en OpenSpec. Alinear escenario, diseño y tareas y obtener aprobación por PR antes de tocar la expectativa REST.
3. Delimitar CA-16 del catálogo a Agregar, identidad y persistencia. Trasladar el envío a CA-7, CA-8, CA-12 y CA-13 de este cambio. Mantener las comprobaciones de regresión existentes. Solo tras aprobar el reemplazo, sustituir la aserción transitoria de POST por la prueba del nuevo contrato, documentando en el PR la equivalencia y cualquier retiro. No retirar pruebas de las rutas REST del servidor.
4. Registrar el fallo real de la nueva expectativa frente al transporte anterior en el commit rojo. Implementar después en un commit verde. Si el POST transitorio nunca llegó a implementarse, registrar ese hecho sin construir una etapa REST artificial. Coordinar el orden de integración para que ambos contratos no se exijan simultáneamente.

## Dependencias de prueba

D simulará `consultar` con resultados o rechazos públicos y controlará el orden de resolución. Aislar DOM, almacenamiento y globales. Reutilizar regresiones existentes sin volver a probar el transporte HTTP, SQL, Zod ni el cálculo del servidor. Coordinar con E Vitest, DOM, descubrimiento de pruebas y ejecución sin Docker con base aislada. E cubre Playwright con datos reiniciados. La integración real requiere cliente y catálogo de D, operaciones de A, endpoint de B y revisión de límites y privacidad con C.
