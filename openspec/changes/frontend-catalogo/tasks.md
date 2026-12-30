# Tareas del catálogo público

Cada CA-N debe tener al menos una prueba que cite su identificador en el nombre. Las regresiones de comportamientos correctos del TP4 pueden pasar desde la primera ejecución. Conservarlas en verde sin provocar fallos artificiales. En cada ciclo registrar qué pruebas ya pasan y qué funcionalidades nuevas fallan por el comportamiento pendiente. Un problema de infraestructura no cuenta como rojo. Registrar el rojo real antes de implementar y el verde después, en commits separados con autorización y el trailer del agente cuando corresponda.

Si un test está mal, corregir primero la especificación en un commit propio. Nunca adaptar una prueba para que pase. Ejecutar `npm test` antes de cerrar tareas de implementación.

## 1. Preparación

- [x] 1.1 Confirmar la aprobación del PR de `spec: frontend-catalogo` antes de implementar y verificar con E que Vitest descubre las pruebas del DOM sin Docker. Registrar la línea de base de `npm test` y de los tres comandos Docker de `AGENTS.md`.
  - Revisión documental del 22/12/2026: Cierre documental de preparación. La aprobación de la spec figura en el PR #31 (`7643441`), ancestro del RED `e7db055`. E confirma descubrimiento DOM sin Docker. Se registran como líneas de base compartidas la ejecución local original de infra-testing y los tres comandos Docker históricos de carrito/pedidos, detallados en el informe de cierre. Son etapas diferentes; no son ejecuciones nuevas del catálogo ni acreditan sus recorridos integrales. Confirmación de Ailén Villalba (E) a las 01:28; ampliación a las 03:44, comunicadas por Valentina en esta revisión. Es una confirmación posterior a los ciclos RED, no una coordinación previa. Véanse las fuentes y los límites en [Preparación y coordinación](../../../docs/cierre-frontend-integrante-d.md#preparación-y-coordinación).

## 2. Consulta y filtros

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5 y CA-6. Simular el cliente, aislar las solicitudes ajenas al menú y registrar en Vitest los fallos de carga inicial, selección de campos, variables y limpieza de filtros.
  - En `e7db055d7a367a2d943934e3f025093281417c0f` pasaron las 238 pruebas anteriores y fallaron las 10 nuevas. El menú seguía consultando `/api/productos` y no invocaba `ObtenerCatalogo`. TypeScript pasó sin errores.
- [x] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5 y CA-6. Unificar las cargas con `ObtenerCatalogo` y traducir filtros. Verificar en Vitest una llamada inicial, campos mínimos y ausencia de REST del catálogo.
  - La carga inicial y los filtros usan la misma consulta con variables separadas. Las pruebas verifican los campos mínimos sin imponer orden, la traducción de tipos, los orígenes, la búsqueda literal y la omisión de filtros vacíos.
  - En `de440f47134713d519f75c00348faeb699c1579a` se aislaron las llamadas del catálogo en cuatro archivos de sesión y se sustituyó el doble REST del menú. Se conservaron las comprobaciones de sesión, permisos, privacidad, concurrencia y carrito.
  - Con el GREEN y los mocks adaptados pasaron 248/248 pruebas de Vitest en 22 archivos, TypeScript sin errores y OpenSpec en modo estricto. El cierre de 2.2 queda pendiente de `npm test`. Siguen abiertas 1.1 y 6.1 para la coordinación externa y las verificaciones integrales con el resolver real, navegador y Docker.

## 3. Presentación

- [x] 3.1 Rojo — CA-7, CA-8, CA-9 y CA-10. Probar tamaño, origen y descripción presentes y cada uno nulo por separado, además de pastelería, una lista de 50 resultados y otra vacía. Registrar diferencias en tarjetas, precios y resumen.
  - En `ec10b88` pasaron las 248 pruebas anteriores y 6 de las 7 nuevas. El único fallo de CA-7 fue el párrafo vacío generado para una descripción nula. TypeScript pasó sin errores.
- [x] 3.2 Verde — CA-7, CA-8, CA-9 y CA-10. Mostrar cada campo disponible y omitir solo los nulos, presentar el precio en pesos y contar resultados visibles. Comprobar los cuatro criterios en Vitest.
  - El renderizado omite el párrafo cuando falta la descripción. Se verificaron la omisión independiente de los opcionales, el orden de las tarjetas, el botón Agregar, el precio final en ARS, el resumen de 50 resultados visibles sin inferir un total y la lista vacía sin errores.
  - Vitest pasó 255/255 pruebas en 23 archivos y TypeScript terminó sin errores. En jsdom se comprobó que el marcado se muestra como texto y que el menú y el carrito funcionan con la sesión pendiente. El cierre formal de 3.2 queda pendiente de `npm test` y siguen abiertas las verificaciones integrales.

## 4. Seguridad y recuperación

- [x] 4.1 Rojo — CA-11, CA-12 y CA-13. Probar texto con marcado, rechazos iniciales y posteriores, errores locales, datos parciales rechazados y recuperación. Registrar qué aserciones fallan sin alterar los criterios.
  - RED `64663d8`. Vitest registró 256 pruebas aprobadas y cinco fallos. CA-11 ya pasaba. En los dos casos de CA-12 y los tres de CA-13 el aviso aparecía dentro de la grilla. En CA-13 también desaparecían las tarjetas y el botón Agregar.
- [x] 4.2 Verde — CA-11, CA-12 y CA-13. Mostrar texto seguro y separar el aviso de la grilla. Verificar que los rechazos conservan el estado y que el éxito siguiente retira el aviso. Mantener en verde las protecciones existentes del TP4.
  - GREEN. El aviso se muestra con `textContent` fuera de la grilla y se retira al recuperar los resultados. Se conservaron las tarjetas, Agregar, el resumen, los filtros y el carrito. Vitest pasó 261/261 pruebas en 24 archivos, TypeScript terminó sin errores y OpenSpec estricto validó el cambio. El cierre de 4.2 queda pendiente de `npm test`. Siguen pendientes las verificaciones integrales.

## 5. Interacciones y carrito

- [x] 5.1 Rojo — CA-14, CA-15 y CA-16. Simular el reloj a 249 y 250 ms y cambiar tipo u origen durante la espera en casos separados. Contar llamadas inmediatas y posteriores al vencimiento y revisar los filtros. Controlar respuestas tardías. Con almacenamiento aislado, agregar y recargar con IDs numéricos y de texto, durante la etapa REST inspeccionar el POST REST simulado y comprobar que un ID inválido impide enviarlo. Registrar regresiones verdes y fallos reales.
  - RED `8fc3bfb`. De las 39 pruebas nuevas pasaron tres y fallaron 36. Hubo dos consultas duplicadas al cambiar filtros, 12 casos de respuestas obsoletas y 22 fallos de conversión o validación de IDs. Vitest registró 264 aprobadas en total y TypeScript terminó sin errores.
- [x] 5.2 Verde — CA-14, CA-15 y CA-16. Verificar en Vitest la cancelación del temporizador, una única consulta inmediata con todos los filtros y el descarte de respuestas obsoletas. Comprobar persistencia sin duplicados ni consultas extra, cantidades y demás ítems intactos y `productoId` numérico seguro y positivo mientras esté vigente el POST. Verificar que un ID inválido conserva el carrito y muestra un aviso seguro. No migrar la creación de pedidos.
  - GREEN. CA-14 a CA-16 implementados. La escritura espera 250 ms y cambiar tipo u origen cancela la espera. Cada cambio invalida las respuestas anteriores. El pedido REST convierte los IDs al enviar y conserva el carrito ante IDs inválidos. Los 16 criterios del catálogo están implementados.
  - Vitest pasó 300/300 pruebas en 25 archivos. TypeScript, OpenSpec estricto y `git diff --check` pasaron sin errores. Seis comprobaciones adicionales en memoria verificaron el descarte de éxitos y errores obsoletos de la carga inicial, durante la espera y con la siguiente consulta ya en curso. El cierre de 5.2 queda pendiente de `npm test`. Siguen abiertas la integración real y las verificaciones de 6.1.

## Transición de CA-16 hacia frontend-carrito-pedidos

- [x] T.1 Obtener aprobación explícita del equipo en PR documental independiente y enlazarla desde pedidos.
- [x] T.2 Registrar en el diseño la correspondencia de pruebas de catálogo, carrito y sesión.
- [x] T.3 Mantener las expectativas REST y su rango de IDs hasta sustituir el transporte.
- [x] T.4 RED — Tras la aprobación, trasladar las expectativas de envío a pedidos y registrar el fallo de la mutación esperada frente al POST vigente.
- [x] T.5 GREEN — Activar juntos CrearPedido, el rango SERIAL y los IDs textuales. Verificar persistencia, identidad y bloqueo sin pérdida de productos.
- [x] T.6 Ejecutar las regresiones de catálogo, carrito y sesión. Documentar la equivalencia y las expectativas retiradas en el PR de implementación.

## 6. Integración y revisión

- [x] 6.1 Con el cliente y el listado real disponibles, verificar en navegador la carga pública, los filtros y Agregar. Registrar en el PR el funcional sin Docker, el funcional en Docker privado, la seguridad desde WSL y el checklist ✔ en Compose conforme a la matriz acreditada. Señalar la revisión de entradas, errores y estado.
  - Conciliación para revisión. La carga y los filtros constan en la verificación manual de D. CA-11 de Playwright acredita Agregar en el catálogo real y la matriz conserva la regresión de entradas, errores y estado. [Matriz y evidencia por tarea](../../../docs/cierre-frontend-integrante-d.md#conciliación-de-acreditaciones-con-e).

## Evidencia de cierre y transición de CA-16

- Aprobación documental: [PR #83](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/83), integrado en f8cdeba.
- Se mantuvo el contrato REST hasta la transición aprobada.
- RED a811c68: traslado de las expectativas de envío a carrito y pedidos.
- GREEN 2e79edc: activación conjunta de CrearPedido, rango SERIAL e identificadores textuales.
- CA-16 conserva identidad, cantidades, persistencia y ausencia de consultas adicionales al agregar productos.
- Las expectativas de envío REST y de IDs superiores al rango SERIAL fueron sustituidas según la especificación aprobada.
- Se conservaron las regresiones de catálogo, carrito y sesión.
- npm test en Docker con DB_NAME=origen_test: código de salida 0 y 536/536 pruebas Vitest en 31 archivos.
- Seguridad: 134/134 pruebas aprobadas y 37/37 controles críticos cubiertos.
- Esta evidencia actualiza los pendientes históricos de npm test de las tareas 2.2, 3.2, 4.2 y 5.2.
- T.6 completada. Regresiones y equivalencia documentadas en el [PR de implementacion #89](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/89).
- La coordinación externa y las verificaciones integrales con la API real permanecen pendientes.
