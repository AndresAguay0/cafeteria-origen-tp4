# Diseño de gestión de pedidos

## Contexto y alcance

En `src/services/pedidos.service.ts`, listar ya parametriza la mesa y ordena por ID descendente. cambiarEstado actualiza por ID sin comprobar el estado anterior. Las pruebas REST cubren el paso de abierto a preparando. Las de autorizacion-rol prueban auxiliares y requieren cobertura de los resolvers reales.

Fragmento del SDL vigente antes de incorporar la ampliación de la decisión 50, con las demás operaciones omitidas.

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

La decisión 50 amplía exclusivamente `Query.pedidos` con `orden: OrdenPedido = DESC`. El enum admite `ASC` y `DESC`. `Mesa.pedidos` conserva su firma vigente.

El cambio cubre la funcionalidad 6. Mantener la creación y la consulta pública. Usar tipos generados y TypeScript estricto sin `any`. DataLoader, la caché por solicitud y sus pruebas específicas corresponden a la funcionalidad 10.

## Cuatro decisiones aprobadas para revisar en el PR

1. **Listado.** Omitir filtros nulos. Normalizar limit omitido o null a 50. Aceptar 1 a 100 inclusive y rechazar los demás valores con BAD_USER_INPUT. Aplicar primero los filtros, luego ordenar por ID numérico y finalmente limitar. En `Query.pedidos` el orden efectivo es `DESC` ante omisión, `null` o `DESC` explícito, y `ASC` cuando se solicita. En `Mesa.pedidos` es siempre `DESC`.
2. **ID de la mutación.** Tras la coerción de ID!, aceptar solo dígitos decimales con valor entre 1 y 2147483647 (SERIAL). Rechazar el resto con BAD_USER_INPUT. Un identificador válido ausente produce NOT_FOUND porque la mutación devuelve Pedido! y no puede expresar ausencia mediante null sin error.
3. **REST transitorio.** Conservar GET y PATCH con sus formas de respuesta, estados HTTP y comportamiento actual. Mantener el listado REST sin límite implícito. El equipo debe revisar el riesgo de elusión descrito abajo.
4. **Estado persistido desconocido.** Al leer un valor ajeno al enum, informar INTERNAL_SERVER_ERROR saneado. Al intentar modificar esa fila, devolver BAD_USER_INPUT sin alterarla. Un enum inválido enviado por el cliente falla durante la validación o coerción con BAD_USER_INPUT.

## Permisos y listado compartido

Después de la validación de GraphQL, ejecutar requerirRol en cada resolver antes de leer o escribir pedidos. Query.pedidos y Mesa.pedidos admiten BARISTA, MOZO y ADMIN. Mutation.cambiarEstadoPedido admite BARISTA y ADMIN. Conservar el control propio de Pedido.cliente mediante tieneRol. Verificar autorizacion-rol CA-1 a CA-5 y CA-14 a CA-19, también con alias y fragmentos.

Usar una única operación de listado en el servicio para ambos campos GraphQL. Query.pedidos acepta mesaId entre 1 y 20. Mesa.pedidos siempre toma numero del padre, incluso si los argumentos opcionales son null. Convertir el número a texto para pedidos.mesa. Sin filtro de mesa incluir retiros. Combinar mesa y estado con AND, usar fragmentos SQL fijos y ligar todos los valores, incluido LIMIT. Sin coincidencias devolver [].

La dirección corresponde a cada campo. `Mesa.pedidos` mantiene el orden descendente independientemente del orden de la raíz. Elegir la dirección SQL entre variantes fijas `ASC` y `DESC`, sin interpolar entradas del usuario ni tratar la dirección como parámetro de datos. Ligar mesa, estado, límite e identificadores. La verificación específica de la dirección SQL corresponde a [cola-barra CA-5](../cola-barra/specs/cola-barra/spec.md).

## Coordinación con cola-barra

Gestión aporta el listado compartido, sus filtros, límites, orden descendente de referencia, controles de autorización y transiciones atómicas. La incorporación de `orden` al esquema y al resolver, la regeneración de tipos y el soporte de `ASC` corresponden a `cola-barra`. Gestión puede desarrollarse, verificarse y cerrarse de forma independiente con el argumento omitido. `cola-barra` extiende el listado y reutiliza las regresiones de gestión.

Conservar la delegación de [consulta-pedido CA-15 a CA-17](../consulta-pedido/specs/consulta-pedido/spec.md) y la clave de [dataloader-pedidos CA-6 y CA-7](../dataloader-pedidos/specs/dataloader-pedidos/spec.md) por número de mesa, estado y límite efectivos, con orden descendente por mesa.

## Orden de integración con consulta-pedido

1. Ambos cambios pueden comenzar TDD en paralelo. Acordar el contrato del listado y del adaptador de Pedido. Usar dobles únicamente en pruebas para aislar los componentes que aún falten. Ningún cambio necesita que el otro esté terminado.
2. Gestión aporta el servicio de listado y Query.pedidos. Las tareas 4.1 y 4.2 de [consulta-pedido](../consulta-pedido/tasks.md) permiten probar la autorización y delegación de Mesa.pedidos con un doble. Cuando estén disponibles ese resolver y el servicio, conectar ambos según las tareas 4.3 y 4.4 de consulta-pedido y verificar su CA-17. El listado raíz y las transiciones pueden avanzar de forma independiente.
3. Compartir el adaptador de Pedido en cuanto esté disponible. El primer cambio que necesite el mapeo real lo aporta y el segundo reutiliza la misma implementación. Las pruebas integrales requieren componentes reales. No duplicar resolvers, tablas de conversión ni lógica de listado.

### Estados y detalle histórico compartidos

Usar una única correspondencia bidireccional de la decisión 14 en la capa de resolvers para consulta pública, listados, filtros y respuesta de la mutación. El reconocimiento de estados debe ser común. Ante un valor almacenado desconocido, la lectura produce INTERNAL_SERVER_ERROR saneado. Al modificar, el servicio verifica el origen bajo bloqueo y rechaza con BAD_USER_INPUT antes de escribir. Las reglas de transición pertenecen al servicio.

Para CA-20, construir la respuesta con el estado de la fila devuelta por RETURNING y resolver los campos solicitados con el adaptador compartido. Conservar fecha, mesa y cliente autorizado. Reutilizar la lectura por lote de ítems y productos, incluidos inactivos, sin consultas individuales por pedido o línea. Calcular cada subtotal con cantidad y precio unitario guardado y devolver el total persistido. El SDL no expone el precio unitario en ItemPedido. Comprobarlo en la base y mediante el subtotal. Ver [consulta-pedido CA-3 y CA-9 a CA-11](../consulta-pedido/specs/consulta-pedido/spec.md) y su tarea 3.4.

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

GET REST permite consultar datos de clientes y PATCH permite eludir los permisos y las transiciones de GraphQL, incluso sobrescribir el resultado de una operación válida. Registrar ambos riesgos en el PR y acordar su corrección o retiro por separado. No convertir las vulnerabilidades en requisitos de regresión. Para revertir la integración, retirar los resolvers nuevos conservando REST y los datos. Gestión no introduce cambios propios al SDL ni requiere migraciones de datos. La ampliación del esquema prevista por la decisión 50 pertenece a `cola-barra`.
