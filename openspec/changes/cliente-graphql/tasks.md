# Tareas del cliente GraphQL

Cada criterio tendrá al menos una prueba cuyo nombre empiece con su CA-N. Registrar cada rojo y su verde en commits separados, en ese orden, con autorización y el trailer del agente cuando corresponda. No modificar pruebas para lograr el verde. Si un criterio es incorrecto, corregir primero la especificación en un commit propio.

## 1. Preparación

- [x] 1.1 Confirmar la aprobación grupal del PR de `spec: cliente-graphql` y verificar que la rama de implementación parte de la especificación aprobada.
- [x] 1.2 Pendiente con E antes del primer rojo. Confirmar ruta, extensión y descubrimiento de las pruebas del cliente con Vitest. Verificar que `npm test` corre unitarios, resolvers e integración sin Docker, con base en memoria o de prueba (consigna, pág. 10). Registrar también la línea de base de `AGENTS.md` con `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Resolver con el equipo cualquier fallo previo.
  - Conciliación para revisión. `30f32f4`, `c74c72b` y `8f69b6e` anteceden a `aaa4472`. Vitest documenta ruta, extensión y descubrimiento, y la suite del cliente acredita el aislamiento de `fetch`. La matriz conserva el funcional integral posterior en `c899660`. Falta constancia de coordinación con E antes del primer RED. [Evidencia y alcance](../../../docs/cierre-frontend-integrante-d.md#infraestructura-y-coordinación-previa).
  - Estado comunicado el 22/12/2026: E confirma la infraestructura Vitest y que la reserva exclusiva continúa en validación operativa; el piloto de catálogo fue exitoso, sin habilitar todavía uso general. Cliente y barra cuentan con recorridos Playwright implementados cuya validación coordinada espera la acreditación del entorno. Esto no satisface la coordinación anterior al primer RED ni acredita `npm test` integral sin Docker; 1.2 sigue pendiente.
  - Revisión documental del 22/12/2026: Permanece abierta. Se acreditan ruta y descubrimiento (`tests/vitest/**/*.vitest.test.{ts,js}`), aislamiento y la línea de base común. No se acredita la coordinación con E antes del primer RED ni una ejecución integral de `npm test` sin Docker que cubra unitarios, resolvers e integración en el estado del cliente. Las 1473 pruebas Vitest no incluyen Node Test Runner. La base original y los resultados Docker históricos no sustituyen ese requisito. Confirmación de Ailén Villalba (E) a las 01:28; ampliación a las 03:44, comunicadas por Valentina en esta revisión. Es una confirmación posterior a los ciclos RED, no una coordinación previa. Véanse las fuentes y los límites en [Preparación y coordinación](../../../docs/cierre-frontend-integrante-d.md#preparación-y-coordinación).

## 2. Solicitud y respuesta exitosa

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4 y CA-5. Cargar el script aislado, comprobar que solo publica `globalThis.consultar`, simular `fetch` y restaurar los globales. Verificar que fallan por falta del cliente o del comportamiento pedido y registrar la salida de Vitest.
- [x] 2.2 Verde — CA-1, CA-2, CA-3, CA-4 y CA-5. Exponer solo `globalThis.consultar(operacion, variables)` con auxiliares privadas en `src/public/js/graphql.js`, enviar el POST JSON con sesión del mismo origen y devolver `data`. Verificar los cinco criterios con Vitest y ejecutar `npm test`.

## 3. Errores GraphQL y privacidad

- [x] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9 y CA-12. Probar errores con HTTP 200, 400 y 405, datos parciales, primer error, instancias de `Error`, conservación de un mensaje simulado distinto del predeterminado, mensajes inválidos con código esperado y códigos internos, desconocidos o ausentes con detalles técnicos. Registrar los fallos de Vitest y comprobar que siguen pasando los casos de éxito.
- [x] 3.2 Verde — CA-6, CA-7, CA-8, CA-9 y CA-12. Priorizar los errores sobre el estado HTTP y los datos. Usar `Error` con `extensions.code`, conservar mensajes públicos válidos y aplicar los respaldos de CA-12. Verificar que se conserva el código esperado incluso con mensaje inválido, la ausencia de detalles del servidor y `npm test` en verde.

## 4. Red y respuestas inválidas

- [x] 4.1 Rojo — CA-10 y CA-11. Simular fallos de red, JSON inválido, estructuras incorrectas y HTTP no exitoso sin errores GraphQL. Comprobar `instanceof Error`, el mensaje de respaldo y la ausencia de `extensions`. Registrar qué aserciones fallan en Vitest.
- [x] 4.2 Verde — CA-10 y CA-11. Rechazar con `Error` y el mensaje local correspondiente sin `extensions` ni causa original. Comprobar con Vitest los rechazos exactos y ejecutar `npm test`.

### Evidencia histórica del cierre documental

El [cierre de cola-barra](../archive/2026-12-20-cola-barra/tasks.md) registrado en `8d0603e` acredita `npm test` en Docker con PostgreSQL aislado. Aprobaron 308 pruebas Node y 391 Vitest, sin fallos ni cancelaciones.

- **2.2** — `aaa4472` → `a64cdb4`. CA-1 a CA-5 verifican la única función pública del ciclo, el POST JSON con sesión del mismo origen y la devolución de `data`.
- **3.2** — `459c0c2` → `ffa2a4c`. CA-6 a CA-9 y CA-12 cubren prioridad del primer error, código, mensajes de respaldo y descarte de detalles internos.
- **4.2** — `a45e95c` → `af35c8a`. CA-10 y CA-11 comprueban errores locales de red y respuesta inválida sin extensiones ni causa original.

## 5. Verificación conjunta

- [x] 5.1 Verificar que `npm test` incluye los doce criterios, que `npm run test:seguridad` pasa y que `npm run check:security` termina en ✔. Registrar resultados en el PR y señalar para revisión sesión, validación de respuestas y manejo de errores.
  - Cierre documental del 23/12/2026. El [PR #67](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/67) identifica CA-1 a CA-12 y solicita revisar sesión, validación de respuestas y privacidad de errores. El [registro del PR #182](https://github.com/AndresAguay0/cafeteria-origen-tp4/blob/5388ab6/SEGURIDAD-GRAPHQL.md#5-evidencias-y-resultados-de-testing) completa la evidencia. En `2bb5137`, `scripts/test-aggregate.ts` ejecutaba `test:vitest` y el patrón de `vitest.config.ts` incluía las suites `cliente-graphql*.vitest.test.ts` con los doce CA. `npm test` terminó con salida 0 (308/308 Node y 1198/1198 Vitest), seguridad 213/213 y checklist ✔ 37/37 sobre el clon. El detalle del entorno figura en el [cierre de D](../../../docs/cierre-frontend-integrante-d.md#ramas-remotas-consultadas).

La integración real de `yo` requiere el endpoint y el resolver de B. Coordinarla en la migración de sesión. La revisión de `textContent`, del estado de cada pantalla y de las excepciones REST corresponde a las migraciones posteriores.

## 6. Ampliación del transporte para imágenes

- [x] 6.1 Validar y obtener aprobación de la ampliación documental de cliente-graphql antes de modificar pruebas o implementación.

- [x] 6.2 Rojo — CA-13, CA-14 y CA-17. Verificar las funciones globales autorizadas, ruta fija, método POST, encabezados, credenciales, campos permitidos y bloqueo de solicitudes sin token válido. Adaptar CA-1 al contrato aprobado.

- [x] 6.3 Verde — CA-13, CA-14 y CA-17. Implementar subirImagen en graphql.js sin modificar el comportamiento de consultar.

- [x] 6.4 Rojo — CA-15 y CA-16. Probar confirmaciones válidas, respuestas inválidas, rechazos HTTP, errores de red y ausencia de reintentos automáticos.

- [x] 6.5 Verde — CA-15 y CA-16. Implementar la validación de respuestas y el tratamiento seguro de errores REST.

- [x] 6.6 Verificar CA-1 a CA-17, TypeScript, OpenSpec estricto y las regresiones del cliente GraphQL.
    - Evidencia: 102/102 pruebas de cliente-graphql y 595/595 pruebas Vitest aprobadas en 37 archivos.
    - Typecheck, codegen:check, OpenSpec estricto y git diff --check aprobados.

- [x] 6.7 Coordinar la integración con frontend-admin CA-37 y CA-38 y migracion-csrf-token-graphql CA-30.
  - **Cerrada al 23/12/2026.** Decisión 17 y PR #143, #160, #161, #162 y #168. Cliente CA-15 y CA-16, migración CSRF CA-30 y administración CA-37 y CA-38 cubren la consulta del token, el POST único a `/api/admin/imagenes` y el descarte de resultados obsoletos. `eec4727` vincula el panel con el transporte real.

## 7. Operaciones administrativas constantes (C.2)

- [x] 7.1 Rojo — CA-18. Verificar que R3 y R4 detecten las 13 operaciones inline de `admin.js`. Confirmar que R5 preserve las huellas originales de los 16 documentos y sus vínculos en `63fd2da` y que R6 mantenga la protección de imágenes (CA-1, CA-13 y CA-17).
  - `811bd69` agregó R3–R6. La ejecución exploratoria registrada abajo dio fallos en R3 y R4 y aprobó R5 y R6. Git confirma que `admin.js` y `graphql.js` eran idénticos a los de `63fd2da`. El diff con `e106495` identifica los 13 literales en las llamadas.
- [x] 7.2 Verde — CA-18. Extraer las 13 operaciones a constantes sin cambiar documentos, variables, consumidores, permisos, concurrencia ni manejo de errores. Verificar R3–R6, las pruebas del panel y el extractor de documentos reales.
  - `e106495` solo agregó las constantes y sustituyó los 13 argumentos en `admin.js`. El equipo validó `2bb5137` con Node v22.24.0. Pasaron Vitest (1198/1198, incluidos R3–R6 y el panel), `npm test` y seguridad (213/213, incluida la suite de límites que importa el extractor de documentos reales). [Resultados y entorno del PR #182](../../../docs/sesiones/2026-12-21-cliente-graphql-ca-18-abreviada.md).

### Pendiente grupal de cierre (C.1)

En la ejecución exploratoria fallaron R1–R4 y pasaron R5 y R6. Por acuerdo del equipo, R1 y R2 se difieren al cierre general. El integrante que termine último sus tareas de implementación e integración será responsable de retirar los helpers y las rutas REST heredadas y de verificar con R1 y R2 que solo `graphql.js` use `fetch`. Se conserva la excepción protegida `POST /api/admin/imagenes` de la decisión 17. Este pendiente grupal queda fuera de CA-18.

**Cierre tecnico 31/12/2026:** 1.2: infraestructura previa al RED y regresion acreditadas. Coordinacion previa no acreditada.
