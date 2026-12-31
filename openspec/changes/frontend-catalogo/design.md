# Diseño del catálogo público

## Contexto

El menú del TP4 usa `api(urlCatalogo())` tanto al iniciar como al filtrar. REST devuelve filtros y total junto a los productos. El cliente GraphQL resuelve la promesa directamente con `data` o rechaza con un `Error` público. La pantalla se ocupa del DOM y del estado de la interfaz (consigna, págs. 8 y 9).

## Objetivo y límites

Reunir ambas cargas en un solo flujo. Cargar el script clásico `/js/graphql.js` antes de `/js/app.js` y consumir exclusivamente `globalThis.consultar(operacion, variables)` para el catálogo. Mantener privadas las funciones auxiliares y conservar la integración existente con el carrito. Las otras funciones REST de la página se migrarán en cambios independientes.

## Decisiones

### Contrato de lectura (CA-1 a CA-6)

El SDL de `src/graphql/schema.graphql` permanece intacto. Fragmento de referencia de la consulta pública y su entrada:

```graphql
type Query {
  productos(filtro: FiltroProductos, limit: Int = 50): [Producto!]!
}
input FiltroProductos {
  tipo: TipoProducto
  origen: String
  texto: String
  precioMax: Int
}
```

1. Definir en la pantalla la constante de la operación nombrada `ObtenerCatalogo` con la variable opcional `$filtro: FiltroProductos`. Seleccionar exactamente los campos de CA-2. La lista alcanza para agregar al carrito sin consultas individuales.
2. Conservar los tres filtros existentes. Traducir `espresso` a `EXPRESO`, `filtrado` a `FILTRADO` y `pasteleria` a `PASTELERIA` (decisión 11). Convertir a mayúsculas produciría el valor inválido ESPRESSO. Mapear `variedad` a `origen` y `q` a `texto`, omitiendo campos vacíos. El precio máximo queda en el contrato del servidor (decisión 19), sin nuevo control visual.
3. Mantener los orígenes estáticos del HTML. Así se evita otra consulta y se preserva el selector actual.
4. Omitir `limit` para usar 50 (máximo 100, decisión 9). El servidor filtra y ordena antes de limitar. El resumen cuenta solo productos recibidos porque el contrato carece de total y cursor.
5. Invalidar respuestas anteriores en cuanto cambie un filtro. Cada solicitud conserva una versión y una copia de los filtros. Comparar la versión antes de aplicar cualquier éxito o fallo evita mezclar búsquedas, incluso si el texto vuelve a su valor inicial. Esto conserva la firma del cliente sin exigir cancelación de red.

### Presentación y estado (CA-7 a CA-13)

Usar `productos` del resultado y traducir los tipos a etiquetas legibles. Mostrar tamaño, origen y descripción de forma independiente a partir de `tamanio`, `variedad.nombre` y `descripcion` (decisiones 20 y 25). Omitir solo los campos nulos y comprobar que exista `variedad` antes de leer su nombre. Reutilizar el formato monetario actual con el precio del servidor. No solicitar gramos ni componentes del precio.

Actualizar juntos tarjetas, productos en memoria y resumen con el texto de la solicitud aceptada. Una lista vacía válida sustituye la grilla y el contador. Un rechazo mantiene el resultado anterior y los controles actuales. Mostrar el aviso separado de la grilla, retirar la carga inicial cuando corresponda y limpiar el aviso en el siguiente éxito vigente.

Construir nodos de texto y usar `textContent` para datos y errores, sin insertar HTML ni mostrar excepciones completas. El mensaje público depende del contrato de `formatError` y de los respaldos de `cliente-graphql` (decisiones 30, 31 y 34). La pantalla no interpreta HTTP ni duplica la tabla de mensajes. Un rechazo por datos parciales sigue el mismo flujo de error.

### Eventos y carrito (CA-14 a CA-16)

Reiniciar la espera de 250 ms en cada entrada de texto. Al cambiar tipo u origen, cancelar primero el temporizador pendiente y consultar inmediatamente con todos los filtros vigentes, incluido el texto recién escrito. Verificar que al vencer el plazo original no haya otra llamada.

#### CA-16. Identidad de productos y transición del transporte de pedidos

En `app.js`, el botón entrega `data-id` como texto y el carrito compara IDs como texto. Conservar esa comparación para que `5` y `"5"` identifiquen el mismo ítem. Mantener la delegación del botón y el arreglo JSON de `localStorage` bajo `origen.carrito` con `id`, `nombre`, `precio` y `cantidad`. Admitir ambos formatos al recargar sin reescribir IDs guardados. Filtrar no elimina ítems.

Mientras se use REST, `src/services/pedidos.service.ts` exige un entero seguro positivo. Normalizar solo al construir los ítems del POST existente. Aceptar números enteros seguros positivos y su representación decimal canónica en texto. Rechazar valores vacíos, fraccionarios, no numéricos, no positivos o fuera del rango seguro antes de enviar, sin truncar, omitir ítems ni vaciar el carrito. Informar el fallo local mediante `textContent` sin reflejar el ID.

Mantener la ruta, mesa, cliente y cantidades. Cada ítem enviado contiene solo `productoId` numérico y `cantidad`. La comprobación de CA-16 intercepta el POST simulado sin crear pedidos reales. La migración de `crearPedido` a GraphQL queda fuera del cambio.

La aprobación de este ajuste no activa el nuevo límite. Hasta sustituir el POST, conservar la aceptación de enteros seguros positivos hasta `Number.MAX_SAFE_INTEGER`. La sustitución se realiza en un único ciclo RED–GREEN de `frontend-carrito-pedidos`, después de aprobar el PR documental. CA-16 queda centrado en Agregar, identidad y persistencia. La validación y el envío corresponden a CA-7, CA-8, CA-12 y CA-13 de ese cambio.

Con `CrearPedido`, admitir enteros numéricos o texto decimal canónico de 1 a 2147483647 inclusive (SERIAL). Comparar por identidad sin reescribir los IDs válidos guardados. Enviar `productoId` como string GraphQL `ID` en las variables. Rechazar signos, espacios, ceros iniciales en texto, fracciones, exponentes textuales, tipos inesperados y valores fuera de rango. No truncar, omitir líneas, convertir datos inválidos en válidos ni fusionar duplicados recuperados. Si algo falla, conservar los productos y bloquear el envío completo.

##### Correspondencia de pruebas al sustituir el POST

En `tests/vitest/`, con sufijo `.dom.vitest.test.ts`:

- `frontend-catalogo-interacciones`: conservar los tres casos de alta, incremento y recarga, incluidos los demás ítems y la ausencia de consultas extra. Trasladar las aserciones de envío a pedidos. Para número y texto, sustituir los dos éxitos de `Number.MAX_SAFE_INTEGER` por rechazos, aceptar 2147483647 y rechazar 2147483648. Mantener los 19 casos inválidos, el aviso seguro, la ausencia de envío y el carrito intacto.
- `frontend-carrito-pedidos-persistencia`: adaptar la captura del envío tras quitar duplicados para verificar cantidades y líneas en las variables de la mutación.
- `frontend-carrito-pedidos-regresiones`: comprobar que resolver la última línea inválida habilita una sola mutación y retira el aviso local.
- `frontend-carrito-pedidos-regresiones-adicionales`: reemplazar las respuestas REST simuladas por resoluciones y rechazos del cliente. Conservar privacidad y separación de avisos respetando el bloqueo de ediciones durante la mutación.
- `frontend-sesion-concurrencia`: simular la confirmación GraphQL del pedido 42 para seguir verificando la continuidad del carrito, el formulario y la confirmación al cambiar la sesión.

Conservar las pruebas REST del servidor. Verificar que la pantalla no llame al POST una vez activa la mutación.

## Riesgos, dependencias y verificación

- El PR #29 define el contrato. Simular `consultar` para probar la pantalla sin repetir las pruebas del transporte. Aislar las cargas ajenas al catálogo y restaurar globales, DOM, almacenamiento y temporizadores entre casos.
- Coordinar con E el entorno DOM, la ubicación y el descubrimiento de pruebas con Vitest en `npm test` sin Docker. No se presupone una biblioteca nueva. E cubre Playwright con la API real.
- Para la integración se requieren el cliente implementado por D, el endpoint de B y el resolver de productos de A. Verificar con C límites y mensajes públicos. El servidor conserva autorización, parametrización, validación de filtros y cálculo de precios.
- Una respuesta tardía puede modificar también el producto asociado al botón. Comprobar con promesas controladas tanto el contenido visible como la selección al agregar.
