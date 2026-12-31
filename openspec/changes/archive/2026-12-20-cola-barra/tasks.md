# Tareas de cola de barra

Plan de A para después de la aprobación. D mantiene sus tareas de interfaz en `frontend-barra`. Crear una prueba por criterio con nombre `CA-N: comportamiento` e incluirla en `npm test`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea.

En RED, registrar como fallo legítimo únicamente una aserción que falle por comportamiento requerido todavía ausente. Resolver antes los errores de configuración, importación, compilación, infraestructura o preparación de datos.

Si un comportamiento ya está cubierto y pasa, registrarlo como regresión en verde. No provocar fallos artificiales ni modificar pruebas para hacerlas pasar. En GREEN, implementar únicamente el comportamiento faltante.

## 1. Preparación

- [x] 1.1 Antes de iniciar la implementación, confirmar la aprobación de `cola-barra` y de los ajustes contractuales de `gestion-pedidos` identificados en `design.md`. No iniciar la implementación mientras falte alguna de las dos aprobaciones.
- [x] 1.2 Registrar con D la selección de campos de CA-6. Consultar antes de modificar otras especificaciones. Verificar disponibilidad del listado de gestión, Codegen, DataLoader y reglas de límites para cada integración.
  - Confirmación contractual del integrante D recibida el 2026-12-20, con referencia al PR #124 de `frontend-barra`. `ConsultarBarra` usa los alias `pendientes` para `PENDIENTE` y `enPreparacion` para `EN_PREPARACION`, ambos en `ASC` y con límite de 50 pedidos por estado. Selecciona `id estado mesa { numero } items { cantidad producto { nombre } }` en ambas columnas. D aprobó CA-6 y CA-7 de `frontend-barra` y confirmó que no se requieren modificaciones contractuales. [Documento real de la barra](../../../src/public/js/barra.js)
  - El listado raíz y el listado anidado por mesa delegan en el servicio compartido `listarPedidos`. El listado raíz admite `ASC` y el listado por mesa mantiene `DESC`. [Servicio de pedidos](../../../src/services/pedidos.service.ts)
  - GraphQL Code Generator genera los tipos desde el SDL y `npm run codegen:check` pasó en 4.4. DataLoader crea los cargadores por solicitud. En 4.2 se verificó la coordinación de las cabeceras y las tandas de ítems y productos. En 4.3 pasaron la regresión de lecturas independientes y la invalidación después de `COMMIT`. [Configuración de Codegen](../../../codegen.ts) · [Cargadores](../../../src/graphql/loaders.ts)
  - CA-11 de `limites-consulta` verificó 2 alias, profundidad 4 y costo 802, dentro de los máximos de 5, 6 y 1000. La batería de seguridad de 4.4 volvió a aprobar ese criterio. [Regresión de límites](../../../tests/seguridad-limites-consulta.test.ts)
  - La corrida de cierre de 1.2 pasó `npm test` en Docker con PostgreSQL aislado conforme a la decisión 56. Pasaron 308 pruebas Node y 391 Vitest, con 0 fallidas y 0 canceladas.
- [x] 1.3 Al incorporar una nueva suite de `node:test`, actualizar la selección correspondiente de `package.json` y `tests/vitest/fixtures/approved-node-selections.json` según `infra-testing` CA-2, CA-6 y CA-7. Mantener el inventario raíz completo y las listas funcionales y de seguridad independientes de `package.json`. Verificar que la suite se ejecuta en las selecciones previstas sin alterar las restantes.
- [x] 1.4 Si se modifica `package.json`, reconstruir y recrear el servicio `app` con `docker compose up -d --build app` antes de las verificaciones afectadas. Comprobar que el contenedor dispone de los scripts y dependencias actualizados.

## 2. Contrato y permisos

- [x] 2.1 RED — CA-1, CA-2 y CA-7. Probar omisión, nulos, DESC, valores inválidos y accesos rechazados en ambos alias. Comprobar códigos y ausencia de lecturas con un doble del servicio. Registrar los fallos atribuibles al argumento ausente y las validaciones y permisos que ya pasen como regresiones.
- [x] 2.2 GREEN — CA-1, CA-2 y CA-7. Ampliar solo el listado raíz y regenerar tipos. Verificar compilación estricta, normalización del nulo y uso de `requerirRol` antes de delegar. Comprobar que las tres pruebas pasan.

## 3. Selección del servicio

- [x] 3.1 RED — CA-3, CA-4 y CA-5. Preparar datos aislados con ID de distinta longitud. Observar el corte por estado y mesa, el orden anidado y las sentencias con sus parámetros. Registrar discrepancias reales al solicitar ASC y conservar como regresión el comportamiento ya cubierto de `Mesa.pedidos`.
- [x] 3.2 GREEN — CA-3, CA-4 y CA-5. Seleccionar direcciones SQL fijas después de filtrar y antes de limitar. Revisar que ninguna entrada se interpole. Verificar ambos órdenes, el rechazo del argumento anidado y las regresiones de gestión CA-9 a CA-13 y CA-27.

## 4. Integración de la cola

- [x] 4.1 RED — CA-6. Ejecutar por HTTP la selección mínima acordada con D con 51 coincidencias por estado. Comparar los ID y relaciones de cada alias. Registrar fallos funcionales o cobertura previa en verde. Medir por separado las sentencias por tanda con caché inicial vacía.
  - CA-6 pasó como regresión funcional en verde con el documento real de `barra.js`. Cada alias devolvió sus 50 ID menores en ASC con las mesas, los retiros y las líneas esperadas.
  - El contador de `pg` registró ambas ejecuciones de una lectura idéntica durante la calibración. Con el contador reiniciado y la caché inicial de la solicitud vacía, tanto la corrida puntual como `npm test` midieron **6 sentencias frente al objetivo de 4**. Se ejecutaron, en orden, cabeceras de `PENDIENTE`, ítems de 50 pedidos, productos para 2 claves, cabeceras de `EN_PREPARACION`, ítems de 50 pedidos y productos para 1 clave. Se contaron todas las ejecuciones de la solicitud.
  - En Docker con PostgreSQL aislado según la decisión 56, pasaron `npm test` (308 Node y 390 Vitest) y `npm run typecheck`. CA-6 quedó en la suite funcional existente `tests/cola-barra-listado.test.ts`.
- [x] 4.2 GREEN — CA-6. Integrar los cargadores por solicitud de ítems y productos donde falte la integración. Comprobar ambos conjuntos de 50 y reutilizar CA-11 de `limites-consulta` con profundidad 4, costo 802 y dos alias. Medir y registrar el total de sentencias SQL del grafo y su desglose por tanda según `design.md`. El objetivo de hasta cuatro sentencias queda pendiente de comprobación. Si se supera, documentar el desvío y revisar la agrupación antes de afirmar su cumplimiento.
  - La aserción de hasta cuatro sentencias falló con seis antes del cambio. `Query.pedidos` ahora coordina la entrega de las cabeceras por solicitud, después de autorizar y validar cada campo. Los cargadores de ítems y productos se ejecutan según la selección de cada alias.
  - Con PostgreSQL aislado y caché inicial vacía, las tres corridas puntuales de CA-6 y la corrida de `npm test` devolvieron ambos conjuntos completos de 50 y midieron **4 sentencias por solicitud**. Se contaron dos lecturas independientes de cabeceras, una tanda de ítems para 100 pedidos y una tanda de productos para 3 claves.
  - Pasó CA-11 de `limites-consulta` con profundidad 4, costo 802 y dos alias. Pasaron CA-13 de DataLoader con tres sentencias, CA-14 de invalidación tras COMMIT, las regresiones de gestión y consulta, `npm test` (308 Node y 390 Vitest) y `npm run typecheck`.
- [x] 4.3 Repetir CA-7 con el servidor integrado. Verificar sin duplicar pruebas los permisos y transiciones de `gestion-pedidos` CA-15 a CA-25, `consulta-pedido` CA-15 a CA-17 y `dataloader-pedidos` CA-5 a CA-7, CA-13 y CA-14.
  - La regresión de `leerListadoRaiz` pasó en verde con la implementación existente. Comprueba que las dos lecturas de una sola tanda se inician antes de resolver sus promesas y que cada una conserva su resultado o error original.
  - En Docker con PostgreSQL aislado según la decisión 56 pasaron los criterios de 4.3, `npm test` (308 Node y 391 Vitest) y `npm run typecheck`. Cola-barra CA-6 registró 4 sentencias del grafo y DataLoader CA-13 registró 3.
- [x] 4.4 Ejecutar y registrar los resultados de los cuatro comandos. Comprobar pruebas funcionales y de seguridad en verde, compilación TypeScript estricta sin errores y checklist de seguridad terminado en ✔.

  - `docker compose exec app npm test`
  - `docker compose exec app npm run test:seguridad`
  - `docker compose exec app npm run check:security`
  - `docker compose exec app npm run typecheck`

  - Las seis verificaciones finales terminaron con código 0 en Docker. La aplicación usó `origen_test` y el rol dedicado `origen_test_runner`, verificados antes de ejecutar las suites conforme a la decisión 56.
  - `npm test` aprobó 308 pruebas Node y 391 Vitest, con 0 fallidas y 0 canceladas en cada suite. Cola-barra CA-6 ejecutó 4 sentencias (2 cabeceras, 1 tanda de ítems y 1 de productos). DataLoader CA-13 ejecutó 3 (1 cabecera, 1 tanda de ítems y 1 de productos).
  - `npm run test:seguridad` con `NODE_ENV=development` aprobó 207 pruebas, con 0 fallidas y 0 canceladas.
  - `npm run check:security` cerró con ✔ en los 37 controles críticos de 37. Quedaron tres controles recomendados pendientes (`AUTH-13`, `AUTH-15` y `CFG-05`).
  - Pasaron `npm run typecheck`, `npm run codegen:check` y `openspec validate cola-barra --strict`.
