# Diseño del panel

## Context

El panel REST inicia lecturas de varias pestañas. El formulario anuncia edición pero la tabla solo permite borrar. El cambio de rol usa una actualización genérica. La subida actual no obtiene el token CSRF. El esquema de referencia es src/graphql/schema.graphql.

## Goals / Non-Goals

Conservar las tareas de ADMIN y aislar datos por sesión. Se excluyen cambios de servidor, gestión general de usuarios, claves de terceros y duplicación de las reglas de autorización. Las propuestas condicionadas requieren acuerdo antes de sus pruebas e implementación.

## Decisions

1. Reutilizar admin.html, styles.css y la navegación existente para conservar las seis secciones actuales.
2. Proponer módulos nativos por área coordinados por admin.js y cuenta.js compartido entre páginas. Acordar la carga con E, manteniendo los scripts clásicos compartidos y sin dependencias nuevas.
3. Reservar el panel a ADMIN verificado. Usar globalThis.sesion, suscribir, verificar, iniciar, cerrar e informarError(generacion, error). Delegar yo, login, logout y cookies para evitar identidades paralelas.
4. Usar globalThis.consultar(operacion, variables) con documentos estáticos nombrados. Delegar transporte, errores GraphQL incluso HTTP 200 y rechazo de datos parciales. Validar además la forma de cada resultado.
5. Consultar al activar cada pestaña o actualizarla manualmente. Invalidar vistas relacionadas tras escrituras y recargar solo la visible. Conservar borradores independientes.
6. ConsultarResumenAdmin($limit: Int!) agrupa facturacion { facturado pedidos }, masVendido { nombre }, cantidadVendidaPorTipo { tipo unidades } y pedidos(limit: $limit) con cinco filas. Depender del orden acordado con A antes de afirmar que son los últimos.
7. ConsultarProductosAdmin($limit: Int!) pide productos(limit: $limit) { id nombre tipo variedad { nombre } precio } y variedades { nombre }. ConsultarProductoEdicion($id: ID!) pide producto(id: $id) { id nombre tipo tamanio gramosCafe variedad { nombre } precioBase precioPorGramo descripcion } solo al editar.
8. Mapear espresso, filtrado y pasteleria a EXPRESO, FILTRADO y PASTELERIA. Traducir tamano, gramos, precio_base y precio_por_gramo a tamanio, gramosCafe, precioBase y precioPorGramo. Enviar variedad por nombre.
9. Validar nombre no vacío, tipo permitido y enteros de 0 a 2147483647 en precios y gramos presentes, sin convertir vacíos a cero. Mostrar precio calculado por el servidor. Acordar con A y B mínimos, longitudes y combinaciones por tipo antes de fijar reglas adicionales.
10. CrearProductoAdmin($input: NuevoProductoInput!) y ActualizarProductoAdmin($id: ID!, $input: ActualizarProductoInput!) seleccionan id en crearProducto y actualizarProducto. En edición proponer enviar solo cambios y usar null para borrar opcionales previo acuerdo. No hay stock ni salida activo. Aunque la decisión 15 menciona activo, no inferirlo ni sobrescribirlo. Acordar omisión y valores por defecto con B.
11. EliminarProductoAdmin($id: ID!) requiere confirmación humana y eliminarProducto igual a true. Respetar la baja lógica sin deducirla de la ausencia en un listado limitado.
12. ConsultarUsuariosAdmin pide usuarios { id usuario nombre rol }. CambiarRolAdmin($usuarioId: ID!, $rol: Rol!) pide cambiarRol { id rol }. Excluir actualizarUsuario y cualquier dato de contraseña de terceros.
13. Comparar identificadores válidos en representación textual al dibujar y al enviar para impedir el cambio de rol propio. El resolver mantiene el control definitivo.
14. ConsultarPedidosAdmin($limit: Int!) y el resumen seleccionan id, mesa { numero }, cliente, estado, total y creadoEn. ADMIN puede preparar o cancelar desde PENDIENTE, marcar listo desde EN_PREPARACION y entregar desde LISTO. Respetar gestion-pedidos sin trasladar el sondeo de barra.
15. CambiarEstadoAdmin($id: ID!, $estado: EstadoPedido!) solicita cambiarEstadoPedido { id estado }. Exigir coincidencia de ambos valores. Reconciliar con lectura nueva e invalidar pedidos, resumen y reportes. Un conflicto con barra no autoriza repetir la escritura.
16. ConsultarReportesAdmin($desde: String, $hasta: String) aplica ambos argumentos a facturacion { facturado pedidos }, ticketPromedio, masVendido { nombre unidades } y cantidadVendidaPorTipo { tipo unidades }. ConsultarVentasPorOrigen($origen: String, $desde: String, $hasta: String) aplica los tres a reportePorOrigen { variedad producto unidades facturado }. Acordar formato, zona, extremos, filtros ausentes, cancelaciones y redondeo del promedio entero. No sustituir origen por variedad.
17. Distinguir cero, colección vacía y null permitido de una forma inválida. Aplicar resultados completos por operación y rotular cada conjunto con sus filtros efectivos para evitar confundir períodos.
18. Proponer con B y frontend-resenas ConsultarResenasAdmin($limit: Int!) con resenas { id autor texto puntaje } y EliminarResenaAdmin($id: ID!) con eliminarResena booleano. Solo tras aprobación, sin borrar desde el listado público.
19. Proponer con B y frontend-sesion una sección de cuenta fuera del panel para cualquier identidad autenticada. CambiarMiContrasena($nueva: String!) solicita cambiarMiContrasena { id }. No transformar la clave ni conservarla al terminar. Acordar política y efecto sobre la sesión.
20. Mantener REST exclusivamente para la subida de imágenes mediante POST /api/admin/imagenes, con JSON nombre y contenidoBase64. Obtener el token mediante la consulta GraphQL nombrada ObtenerCsrfToken { csrfToken }. Validar el token antes de invocar globalThis.subirImagen, conforme a las ampliaciones aprobadas de cliente-graphql y migracion-csrf-token-graphql.
El cliente centraliza el transporte, las credenciales del mismo origen y el encabezado X-CSRF-Token, y valida la respuesta HTTP 201,
la URL autorizada y los bytes. No persistir tokens, utilizar rutas alternativas ni repetir envíos automáticamente.
21. Retirar el botón y consumo de /api/_diagnostico. Mantener ProbarConexionAdmin($host: String!) con probarConexion { comando salida error } para ADMIN. El servidor valida el host y debe garantizar salidas públicas seguras.
22. Bloquear acciones incompatibles por área desde antes de cualquier espera, incluso lectura de archivo. Deshabilitar controles y verificar también en el manejador. Compartir bloqueo entre alta, edición y baja. Invalidar lecturas anteriores al escribir.
23. Diferenciar rechazo explícito de resultado incierto por corte, INTERNAL_SERVER_ERROR o confirmación inválida. No repetir escrituras automáticamente. Advertir del riesgo de duplicar y ofrecer comprobación manual. Un fallo posterior de lectura no anula un éxito.
24. Vincular cada operación con generación de sesión, identidad, permiso, vista, versión de formulario y dueño del bloqueo. Una edición posterior impide sobrescribir el borrador. Solo el dueño libera su bloqueo, incluso si quedó obsoleto. Recalcular disponibilidad inmediatamente y atender una única lectura vigente pendiente.
25. Al perder acceso retirar inmediatamente datos, formularios privados, resultados, archivos y tokens, invalidando trabajos pendientes. Conservar estado público y borradores no secretos todavía autorizados ante fallos ordinarios. No vaciar el almacenamiento global.
26. Renderizar textos y avisos con textContent o nodos DOM. Validar URL de imagen del origen y ruta autorizados. Pedir 50 productos, pedidos o reseñas, máximo 100, advertir posible recorte al alcanzar el límite. Sin cursores ni limit en usuarios, variedades y reportes, acordar cobertura y coste con el equipo.

### Precisiones para la integración

El panel prevé 16 operaciones nombradas, incluidas las condicionadas. Las ocho consultas son ObtenerCsrfToken ConsultarResumenAdmin, ConsultarReportesAdmin, ConsultarVentasPorOrigen, ConsultarProductosAdmin, ConsultarProductoEdicion, ConsultarPedidosAdmin, ConsultarUsuariosAdmin y ConsultarResenasAdmin. Las ocho mutaciones son CrearProductoAdmin, ActualizarProductoAdmin, EliminarProductoAdmin, CambiarEstadoAdmin, CambiarRolAdmin, CambiarMiContrasena, EliminarResenaAdmin y ProbarConexionAdmin. Las operaciones de sesión pertenecen al componente compartido.

En edición, omitir del input cada campo sin cambios. Si se desconoce activo y el usuario no pidió modificarlo, excluir la propiedad por completo. No enviar null ni un valor predeterminado. Un cero válido solicitado se envía como número. Reservar null para el borrado explícito de un opcional cuando B confirme esa semántica. Hasta entonces bloquear ese borrado. Confirmar con B que el servidor preserva los valores omitidos.

### Coordinación pendiente con Alesio

Gestion-pedidos aplica filtros, orden por ID DESC y luego límite. Mantener ese contrato para los cinco pedidos del resumen y los 50 del listado. Acordar con Alesio si la cola de barra necesita FIFO con ID ASC antes de limitar a 50 por estado y si administración debe conservar DESC. Invertir localmente 50 filas recientes deja fuera pedidos antiguos. Evaluar con más de 50 pedidos por estado la cobertura y el rendimiento de ambas consultas, incluidos tiempos de respuesta y coste con el sondeo de barra cada diez segundos. El esquema vigente no admite un argumento de orden. Cualquier cambio requiere acuerdo previo y revisión formal de las especificaciones afectadas. Esta propuesta no modifica el esquema ni frontend-barra.

## Risks / Trade-offs

- A (Alesio) debe confirmar catálogo, orden, límites y concurrencia de pedidos. B (Andy) debe confirmar contratos administrativos, permisos, sesión, reportes y propuestas de cuenta y moderación.
- C debe revisar coste y profundidad de consultas agrupadas, CSRF, restricciones de archivos y seguridad de mensajes. Si una agrupación excede límites, revisar el diseño antes de dividirla.
- E debe confirmar Vitest, entorno DOM, carga de módulos, simulación de APIs de archivo y datos aislados para Playwright. Las pruebas con dobles no acreditan que los resolvers estén disponibles.
- Coordinar con cliente-graphql y frontend-sesion antes de integrar. La aprobación de este documento no modifica sus contratos. Si una decisión pendiente altera un criterio, revisar primero la especificación por PR.
