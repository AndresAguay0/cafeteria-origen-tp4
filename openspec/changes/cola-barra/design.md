# Diseño de la cola de barra

## Contexto y alcance

El esquema actual admite `mesaId`, `estado` y `limit` en la raíz. El servicio REST lista por ID descendente. La decisión 50 amplía el contrato GraphQL de gestión. La antigüedad se determina por ID numérico, sin comparar texto ni fechas. Ordenar solo las tarjetas recibidas no recuperaría pedidos excluidos por el límite.

## Decisiones técnicas de A

1. Tras la aprobación, agregar `enum OrdenPedido { ASC DESC }` y `orden: OrdenPedido = DESC` únicamente a `Query.pedidos`. Regenerar los tipos desde el esquema con GraphQL Code Generator y verificar TypeScript estricto sin `any`. Comprobar la disponibilidad de Codegen al integrar, actualmente sin configuración en la rama. El valor predeterminado del esquema cubre la omisión. Normalizar también el nulo explícito antes de delegar al servicio. Respetar `formatError` para literales y variables inválidos.
2. Ejecutar `requerirRol` de `src/graphql/seguridad.ts` en cada resolver sensible antes de consultar servicios o cachés. Cada alias raíz y `Mesa.pedidos` admite BARISTA, MOZO y ADMIN. Mantener el control de `Pedido.cliente`. Reutilizar la política de `autorizacion` y los mensajes fijos de las decisiones 30 y 31.
3. Extender el listado GraphQL de `src/services/pedidos.service.ts` con dos variantes constantes de orden por ID. El enum selecciona la variante. Nunca concatenar el argumento ni tratar la dirección como parámetro de datos. Ligar mesa, estado, límite e identificadores. Mantener filtros antes del orden y límite al final. La vía anidada fija `DESC` por mesa sin cambiar las claves del cargador. Conservar REST.
4. Mantener `cambiarEstadoPedido` bajo `requerirRol` para BARISTA y ADMIN. Siguen vigentes PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO y PENDIENTE → CANCELADO. Reutilizar las verificaciones de rechazo, atomicidad e invalidación de gestión y DataLoader. La barra de D ofrece solo los dos primeros avances.

## Contrato con D y límites

D mantiene `ConsultarBarra` con variables separadas por estado y límite, ambos alias en `ASC` y la selección `id estado mesa { numero } items { cantidad producto { nombre } }`. A verifica el resultado contra GraphQL. Cada alias cuesta 1 + 50 × 8 = 401. El argumento no suma campos. La ruta más larga es pedidos → items → producto → nombre. Se usan 2 de 5 alias, 4 de 6 niveles y 802 de 1000 unidades de costo (decisiones 36 y 49).

## Coordinación pendiente de aprobación

Estos ajustes se proponen para revisión. Consultar antes de editar cualquier otro cambio.

| Referencia | Ajuste o regresión |
|---|---|
| [Gestión](../gestion-pedidos/specs/gestion-pedidos/spec.md) | En «Filtros y límites», diseño del listado y tarea 3.3, precisar que DESC es predeterminado en raíz y fijo en mesa. Acotar la equivalencia de CA-9 y los mayores ID de CA-10 y CA-11 al orden descendente. Mantener CA-13 y CA-27. El cambio de esquema pertenece a cola-barra. |
| [Consulta](../consulta-pedido/specs/consulta-pedido/spec.md) | Conservar CA-15 a CA-17 y la delegación por mesa. |
| [Barra](../frontend-barra/specs/frontend-barra/spec.md) | D debe alinear CA-6 con ASC y CA-11 con un aviso neutral de posibles pedidos adicionales al alcanzar 50 por columna. Revisar propuesta y diseño sobre pedidos antiguos ocultos. Mantener CA-7 y CA-8 y el reloj de 10 segundos sin superposición de CA-13 y CA-14. |
| [Límites](../limites-consulta/specs/limites-consulta/spec.md) | Reutilizar CA-11 con el documento actualizado. Conservar umbrales y costo. |
| [DataLoader](../dataloader-pedidos/specs/dataloader-pedidos/spec.md) | Conservar CA-5 a CA-7 y CA-14. CA-13 cubre un listado de 20 pedidos con hasta tres sentencias. Medir aparte la operación de dos alias. |

## Riesgos y medición

- **Tandas separadas.** El objetivo de hasta cuatro sentencias SQL del grafo está pendiente de medición. Se esperan dos lecturas de cabeceras, un lote de ítems y uno de productos. Derivar el número de mesa de la cabecera. Compartir cargadores solo dentro de la solicitud. Las dos raíces pueden terminar en momentos distintos y generar más tandas.
- **Conteo incompleto.** Repetir CA-6 por HTTP con caché inicial vacía, líneas y productos repetidos y distintos. Contar todas las ejecuciones del grafo, incluidas repeticiones, excluyendo preparación, sesión, infraestructura y limpieza. Registrar total y desglose por tanda. Si supera cuatro, informar el desvío y revisar agrupación antes de afirmar cumplimiento. El objetivo sigue pendiente hasta medirlo.
- **Cambios concurrentes.** Dos alias no garantizan una instantánea común. Mantener la validación conjunta de D en CA-12 de barra.

## Integración y reversión

Publicar primero el esquema y el servidor compatibles con el panel. Después D puede enviar el argumento. Para revertir, retirar primero el argumento del cliente y luego revertir el servidor y sus tipos. No hay migración de datos.
