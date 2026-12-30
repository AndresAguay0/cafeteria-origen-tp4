# Propuesta de retiro final de REST

## Motivo

El cierre solicitado por Andy completa la migración de Cafetería Origen a GraphQL y elimina las entradas paralelas que dependían del contrato del TP4. `cliente-graphql` dejó R1 y R2 para este cierre grupal.

## Cambios

- **Ruptura de compatibilidad.** Retirar las rutas de negocio, autenticación y diagnóstico de `/api`. Mantener el 404 JSON de rutas desconocidas, `GET /api/salud` para el healthcheck y `POST /api/admin/imagenes` con todas sus protecciones.
- Retirar los helpers REST de `app.js` y `admin.js`; centralizar el transporte en el `graphql.js` existente según R1 y R2. Conservar pantallas, operaciones, servicios, sesiones, estáticos y controles de seguridad, con el mismo SDL.
- Trasladar las aserciones vigentes al transporte GraphQL y retirar las expectativas exclusivas de endpoints eliminados con trazabilidad por caso. Alinear selecciones, fixtures, checklist y acreditaciones con la superficie final.

## Capacidades

### Nuevas

Ninguna.

### Modificadas

- `servidor-graphql` — superficie HTTP final y verificación de los consumidores.
- `sesion`, `sesion-cookies` — login y logout por GraphQL; token de sesión reservado para la subida protegida.
- `administracion`, `administracion-productos`, `administracion-usuarios` — retirar compatibilidad REST y conservar la consulta de pedidos históricos.
- `consulta-pedido`, `crear-pedido`, `gestion-pedidos`, `limpieza-pedidos-test` — retirar contratos de pedidos REST y actualizar la cobertura de limpieza sin perder sus garantías.
- `reportes`, `autorizacion-reportes-rest`, `resenas`, `resenas-rest` — retirar contratos REST y verificar resultados conocidos de reportes con fixtures reproducibles.

- `imagenes-ruta` — conservar la subida y comprobar el 404 de su ruta anterior independientemente de la sesión.

## Impacto

Express, frontend estático, suites Node y Vitest, fixtures y transportes reservados, inventarios funcionales y de seguridad, checklist y registros de acreditación. Se reutilizan las specs de imágenes, los recorridos Playwright y las garantías de reserva. La matriz del diseño identifica el destino de cada grupo de casos y las condiciones para autorizar su ejecución.

## Referencias de la consigna

- Página 2. Retiro del transporte REST y migración de sus pruebas, con las excepciones de imágenes y salud y continuidad de servicios, sesiones y Compose.
- Página 8. Cliente único, documentos con nombre, variables y conservación de las correcciones GraphQL, incluida autorización por campo.
- Página 10. Pirámide de pruebas, funcional sin Docker, seguridad, checklist, dos recorridos E2E y justificación individual en el PR cuando se retire un test.
- Página 11. OpenSpec, criterios numerados, errores con `extensions.code`, diseño y tareas con sus pruebas. El fragmento de SDL de este cambio está vacío porque el contrato se conserva íntegro. La propuesta requiere aprobación del equipo antes del ciclo RED/GREEN.

La decisión 45 exige conservar las rutas de usuarios a las que quitó el hash en la etapa de coexistencia. La aprobación de este cambio debe confirmar el reemplazo de esa cláusula por la retirada, manteniendo la protección contra exposición del hash. El texto exacto queda registrado en [decisiones.md](../../../decisiones.md#propuesta-pendiente-de-aprobación--retirada-de-las-rutas-rest-de-usuarios) para aprobación.
