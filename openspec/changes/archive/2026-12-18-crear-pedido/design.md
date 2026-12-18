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
