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

Query.pedido es público. Delegar en `obtenerConItems` de `src/services/pedidos.service.ts`, que liga el ID mediante $1 en ambas consultas y corta si falta la cabecera. El JOIN solo aporta el nombre del producto. Completar Producto con una consulta por lote parametrizada para los identificadores de las líneas, incluidos los productos inactivos. Asociar los resultados por ID y conservar las líneas repetidas. Evitar una consulta por línea. Mantener los tipos generados y TypeScript estricto sin `any`.

En los resolvers convertir mesa de texto a numero o null para retiro, creado_en a cadena ISO y los estados según la decisión 14.

| Base | GraphQL |
|---|---|
| abierto | PENDIENTE |
| preparando | EN_PREPARACION |
| listo | LISTO |
| entregado | ENTREGADO |
| cancelado | CANCELADO |

Aplicar `tieneRol` en Pedido.cliente y `requerirRol` en Mesa.pedidos antes de listar. Ambos admiten BARISTA, MOZO y ADMIN. Sin permiso, cliente vale null sin error. La lista no anulable propaga el error hasta mesa y conserva los campos hermanos del pedido. Cubrir alias y fragmentos con los mismos controles. Referencias de autorizacion-rol para la consulta • CA-6 a CA-9 y CA-17 a CA-19.

### Orden de integración y dependencias pendientes

Antes de conectar Query.pedido, registrar y verificar Pedido.cliente con datos aislados. Desde la primera respuesta pública, comprobar los permisos con y sin sesión para evitar que el resolver por defecto entregue el nombre guardado.

- **CA-5.** Observar solo el SQL que busca el pedido, sus ítems o sus productos. Las consultas independientes de infraestructura quedan fuera de la medición.
- **CA-11 y funcionalidad 10.** La lectura por lote debe funcionar sin esperar a DataLoader. El cambio de la funcionalidad 10 se ocupará de implementarlo, de la caché por solicitud y de las pruebas específicas de ambos.
- **CA-17 y gestión de pedidos.** Tras autorizar al personal, delegar la mesa y los argumentos en el listado compartido que aportará el futuro cambio de gestión de pedidos. Ese cambio será responsable de filtrar por mesa y estado y aplicar el límite (50 por defecto, máximo 100). Verificar aquí la delegación con un doble de prueba. La integración real queda pendiente hasta disponer del servicio, sin duplicar el listado ni usar el doble en producción.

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
