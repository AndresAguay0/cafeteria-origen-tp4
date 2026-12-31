# Migración del catálogo público a GraphQL

## Motivación

El menú consulta REST por dos caminos, al abrir la página y al filtrar. Un fallo borra las tarjetas visibles y una respuesta tardía puede reemplazar una búsqueda más reciente.

## Cambios propuestos

- Unificar la carga del menú mediante la operación nombrada `ObtenerCatalogo` y el cliente compartido.
- Conservar los filtros de tipo, origen y texto, la presentación en pesos y el botón Agregar.
- Mostrar datos y errores como texto seguro, conservar el último resultado válido ante fallos e ignorar respuestas obsoletas.

## Capacidades

### Nuevas

- `frontend-catalogo` permite a visitantes consultar el menú, combinar filtros y agregar productos visibles al carrito sin iniciar sesión.

### Modificadas

Ninguna. Se consumen los contratos de `cliente-graphql` y `catalogo-productos`.

## Impacto

La futura migración afecta al menú de `src/public/index.html` y su lógica en `src/public/js/app.js`. Se reutilizan los estilos del TP4. No cambia el SDL, el cliente compartido ni las reglas del servidor. El único ajuste previsto al envío REST es adaptar los IDs del carrito al formato numérico exigido por la ruta actual. Quedan fuera el panel, la migración de pedidos a GraphQL, las reseñas, la paginación, el filtro visual de precio máximo y la carga dinámica de orígenes.

El ajuste de CA-16 documenta la transición y mantiene el envío REST actual hasta su sustitución en `frontend-carrito-pedidos`. El límite SERIAL y los IDs GraphQL textuales se activarán junto con esa sustitución. La aprobación documental por sí sola no modifica el transporte ni las pruebas vigentes.

El PR #29 integró la especificación del cliente. Para verificar la integración harán falta su implementación, el servidor, el listado público de A y el entorno de pruebas coordinado con E.
