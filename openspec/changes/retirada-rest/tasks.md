# Tareas

## 1. Aprobación

- [x] 1.1 Revisar el cambio en PR y registrar conformidad con el retiro de los contratos transitorios, incluida la cláusula de conservación de la decisión 45. Aprobar primero las expectativas y la matriz por caso. Verificar OpenSpec estricto y `git diff --check`.
  - Conformidad registrada por indicación del usuario para el [PR #307](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/307), integrado en `origin/dev` por `fbd9022` con la spec y la matriz de `bf2ac35`. La aprobación abarca la sustitución de «Las rutas se mantienen» de la decisión 45 y conserva la protección contra la exposición de contraseñas y hashes. Se verificó el merge en Git y pasaron OpenSpec estricto y `git diff --check`.
- [ ] 1.2 Confirmar con los responsables de frontend y testing las selecciones afectadas, perfiles autorizados y el alcance de R1 y R2. Registrar la base de verificación disponible y los fallos previos. Mantener la secuencia `spec:`, `test: … (rojo)`, `feat: … (verde)`.

## 2. Servidor y navegador

- [ ] 2.1 Rojo. Verificar servidor CA-2, CA-24 y CA-29 con el inventario de rutas y ambos agentes. Reutilizar `imagenes-ruta` CA-1 a CA-12 y sesión CA-30 a CA-32 para carga, protecciones, nombre anterior y token. Confirmar que CA-29 falla mientras exista una ruta de negocio.
  - RED iniciado. [Evidencia aislada de servidor](../../../docs/sesiones/retirada-rest-red.md#servidor).
- [x] 2.2 Verde. Retirar los montajes y conservar salud, subida, 404, estáticos, sesión y cabeceras. Verificar el conjunto de 2.1 y confirmar SDL sin cambios con el diff y `codegen:check`.
  - GREEN sobre `d5f4dd7`. La misma selección RED pasó 294/294 con guarda PostgreSQL. La comprobación HTTP aislada verificó el sitio, panel, barra, cliente GraphQL, `/uploads`, salud y cabeceras Helmet. Pasaron `typecheck`, `codegen:check`, OpenSpec estricto y `git diff --check`. El diff de SDL está vacío.
  - El chequeo HTTP temporal de `OPTIONS /api/admin/imagenes` pasó de esperar `200` con `Allow: POST` a verificar el `404` JSON común. El fallback se ejecuta antes del anuncio automático de métodos. Se verificó además `HEAD /api/salud` con `200` y Helmet. El registro ajustado respeta la [superficie HTTP aprobada](specs/servidor-graphql/spec.md#requirement-superficie-http-final) y el [diseño de la subida y del 404](design.md#superficie-final). Las pruebas RED se conservaron intactas. [Bitácora GREEN](../../../USO-DE-IA.md#retirada-rest-green-de-servidor-y-frontend).
- [ ] 2.3 Rojo. Aplicar R1/R2 para servidor CA-30 y reproducir el fallo por `fetch` heredado. Conservar R3 a R6 y las aserciones de los dobles DOM indicados.
  - RED iniciado. [Evidencia aislada de frontend](../../../docs/sesiones/retirada-rest-red.md#frontend).
- [x] 2.4 Verde. Eliminar los helpers y sus ramas muertas en los dobles. Confirmar R1 a R6, cliente de imágenes y suites DOM de catálogo, carrito, sesión, reseñas, barra y administración.
  - Pasaron las 702 regresiones aisladas complementarias, incluidos los DOM restantes de catálogo, carrito, sesión, reseñas, barra y administración, el cliente GraphQL y el cierre HTTP de Apollo. R1–R6 y el cliente de imágenes quedaron verdes en la selección del RED. La verificación se limitó a Vitest con la guarda PostgreSQL activa.

## 3. Cobertura funcional y limpieza

- [ ] 3.1 Rojo. Conciliar línea por línea la matriz funcional con las suites destino. Verificar catálogo, sesión, detalle y reportes. Incorporar los faltantes concretos, incluidos administración de productos CA-21 y reportes CA-12 sin REST, y comprobar que los casos de datos no se satisfacen con respuestas vacías.
  - RED preparado. [Conciliación por caso y ejecución pendiente de CA-21 y CA-12](../../../docs/sesiones/retirada-rest-red-funcional-limpieza.md#matriz-funcional-por-caso).
- [ ] 3.2 Verde. Ajustar fixtures y transporte para conservar las aserciones aplicables. Registrar el equivalente o motivo de cada retiro antes de eliminar el caso obsoleto. Verificar la selección funcional aprobada y la prueba de estáticos y salud.
  - Migración lista para revisión. [Cobertura y verificaciones pendientes con PostgreSQL](../../../docs/sesiones/retirada-rest-green-funcional-limpieza.md#cobertura-funcional).
- [ ] 3.3 Rojo. Reusar los casos de limpieza CA-1 a CA-11 y CA-AD-1 a CA-AD-6 en puertos aislados. Cubrir el nuevo máximo y ambos campos opcionales, el rechazo de 21, altas ambiguas, fallos de limpieza y pérdida de vigencia.
  - RED reproducido en puertos aislados. [Evidencia de CA-19/20 e impedimento de acreditación real](../../../docs/sesiones/retirada-rest-red-funcional-limpieza.md#red-aislado-de-limpieza).
- [ ] 3.4 Verde. Adaptar los participantes, selección y registro de pedidos a GraphQL. Conservar la limpieza por ID acreditado y probar que las suites aisladas rechazan una selección alterada y permiten solo el alcance revisado. Mantener separados los CA-AM-1 a CA-AM-10 de migración funcional.
  - Pasaron los 273 casos de la selección completa y las 34 regresiones directas con la guarda activa. [Diagnóstico del doble histórico y acreditación real pendiente](../../../docs/sesiones/retirada-rest-green-funcional-limpieza.md#verificación-aislada).

## 4. Seguridad y admisión

- [ ] 4.1 Rojo. Trasladar las aserciones enumeradas en la matriz de seguridad a los casos vigentes. Verificar sesión CA-69/70/71, cookies CA-1 a CA-9 aplicables, administración CA-75/76, imágenes CA-31/73/74, falla 30 por rol y servidor CA-29/31. Cubrir retorno sin hash, dos variantes de login inválido, recuperación tras el límite y los dos perfiles del diagnóstico retirado con sus agentes respectivos.
  - RED preparado. [Matriz por caso, equivalentes GraphQL y acreditaciones reales pendientes](../../../docs/sesiones/retirada-rest-red-seguridad.md#correcciones-de-la-consigna).
- [ ] 4.2 Verde. Adaptar helpers, registros, selección, exclusiones, grafo, transporte y recorrido E. Confirmar con Vitest el rechazo antes de efectos, el drenaje y la limpieza, ausencia de dobles permisivos y conservación del confinamiento de uploads. Actualizar la justificación individual por caso de seguridad retirado.
  - GREEN aislado en revisión. [Traslados por caso, admisión y acreditaciones pendientes](../../../docs/sesiones/retirada-rest-green-seguridad.md#selección-reservada).
- [ ] 4.3 Rojo. Verificar servidor CA-29/31 en el checklist con la ruta retirada, con una ruta de diagnóstico presente en una fixture y con controles de sesión, CSRF y validación ausentes en fixtures de comprobación.
  - RED reproducido con nueve fallos esperados. [Fixtures estáticas y selección aislada](../../../docs/sesiones/retirada-rest-red-seguridad.md#evidencia-aislada).
- [ ] 4.4 Verde. Trasladar los controles del checklist a las ubicaciones vigentes. Comprobar que el resultado falla si falta un control, además de verificar que `npm run check:security` termina en ✔ en el perfil aprobado.
  - Pasaron 165/165 casos de la selección RED y 39/39 controles críticos del checklist estático local. [Evidencia y perfil aprobado pendiente](../../../docs/sesiones/retirada-rest-green-seguridad.md#verificación-aislada).

## 5. Composición y evidencias

- [ ] 5.1 Rojo. Verificar servidor CA-31 y `integracion-runners-reserva` CA-1 a CA-8 con inventarios, fixtures de descubrimiento, selecciones alteradas, omisiones, duplicados y cierre incierto.
  - RED reproducido con 4 fallos esperados y 40 pruebas aprobadas con la guarda activa. [Inventarios, descubrimiento, omisión con duplicado y cobertura reutilizada](../../../docs/sesiones/retirada-rest-red-composicion.md).
- [ ] 5.2 Verde. Alinear scripts y listados funcionales y de seguridad. Revisar que los cambios de fuente, casos y dependencias se reflejen en la admisión antes de una corrida real.
  - GREEN aislado para revisión. [Composición, admisión y verificaciones pendientes](../../../docs/sesiones/retirada-rest-green-composicion.md).
- [ ] 5.3 Ejecutar `npm test` sin Docker y acreditar la vía aislada funcional Docker, seguridad y checklist según cada perfil autorizado. Reutilizar Playwright CA-11/12 con `npm run test:e2e`. Registrar resultado por selección y cierre, y conservar como pendientes las corridas que carezcan de autorización vigente o evidencia suficiente. Verificar `typecheck`, `codegen:check`, OpenSpec estricto y `git diff --check`.
  - Playwright CA-11/12 aprobados en Windows privado sobre 0dd20cc, salida 0 y cierre confirmado. CA-5 previo de solo lectura aprobado. [Evidencia y traspaso](../../../docs/sesiones/retirada-rest-playwright-0dd20cc.md). Los demás perfiles de 5.3 siguen pendientes.
- [ ] 5.4 Incorporar la trazabilidad del PR y la evidencia por revisión a la documentación y al mapa de fallas. Registrar las verificaciones de frontend con R1/R2, los equivalentes de los casos retirados y el estado de cada acreditación, sin cerrar pendientes históricos con resultados de otra revisión.
