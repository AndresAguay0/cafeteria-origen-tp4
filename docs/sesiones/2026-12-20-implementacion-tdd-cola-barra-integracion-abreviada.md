# Transcripción abreviada de la sesión original

## User

Retomamos la implementación de cola-barra, actualmente en 7/12 tareas.

Leé AGENTS.md, decisiones.md, la especificación, diseño y tareas de cola-barra, y las especificaciones consolidadas de gestion-pedidos, consulta-pedido y dataloader-pedidos.

Trabajá únicamente sobre la preparación de 1.2.

- Compará ConsultarBarra del frontend real con la selección acordada en el diseño.
- Confirmá los dos alias, ASC, límite 50 por estado y los campos seleccionados.
- Verificá la disponibilidad del listado compartido, Codegen, DataLoader y las reglas de límites.
- Confirmá profundidad 4, costo 802 y dos alias.
- No inventes una confirmación humana de D. Si falta registrarla, dejá 1.2 pendiente e indicá qué falta.

No modifiques código productivo, pruebas ni especificaciones.

Para verificaciones que requieran PostgreSQL, mantené el entorno aislado conforme a la decisión 56 que utilizamos durante DataLoader. La implementación de base-testing del integrante E todavía no está integrada en dev.

Sin commits ni push. Detenete para revisión antes de 4.1.

---

## Assistant

La consulta real de la barra coincide con el diseño en alias, estados, orden, límite y campos. Voy a validar ese mismo documento contra el esquema y las reglas del servidor en un contenedor sin red.

---

## Assistant

- **Límites.** Validé el documento real con las reglas del servidor y pasó CA-11 de `limites-consulta`. Confirmé **profundidad 4 de 6, costo 802 de 1000 y 2 alias de 5**. Cada alias cuesta `1 + 50 × 8 = 401`.

---

## User

Apruebo la verificación técnica de 1.2. Mantenela pendiente de confirmación explícita de D.

Autorizo únicamente 4.1 RED de cola-barra, correspondiente a CA-6.

- Utilizá por HTTP la operación ConsultarBarra real del frontend, cuya coincidencia con el diseño ya verificamos.
- Prepará datos aislados con 51 pedidos PENDIENTE y 51 EN_PREPARACION, IDs de distinta longitud, productos compartidos y distintos, líneas repetidas, mesas y retiros.
- Comprobá que cada alias devuelva exactamente los 50 pedidos más antiguos de su estado, en orden numérico ASC, con todas las relaciones seleccionadas correctas.
- Instrumentá y calibrá el contador SQL siguiendo el precedente de CA-13 de DataLoader.
- Medí todas las sentencias del grafo con caché inicial vacía, discriminando cabeceras, ítems y productos por tanda según design.md.
- Registrá el total real y comparalo con el objetivo de hasta cuatro consultas.
- No excluyas repeticiones ni ocultes tandas adicionales.
- Si el comportamiento funcional ya pasa, registralo como regresión verde. No fabriques RED.
- Sincronizá las selecciones Node si agregás una suite nueva.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56. Usá el entorno aislado anterior, no la infraestructura de base-testing todavía pendiente de integración.

No modifiques código productivo, SDL, especificaciones ni aserciones anteriores.

Marcá únicamente 4.1 si las comprobaciones son válidas. Informá los resultados y detenete antes de 4.2.

Sin commits ni push.

---

## Assistant

La prueba puntual de CA-6 pasó. El contador, calibrado con dos lecturas idénticas, registró seis sentencias: dos cabeceras, dos tandas de ítems y dos de productos.

---

## User

Apruebo 4.1 como regresión funcional verde, con desvío de rendimiento documentado.

Implementá únicamente 4.2 GREEN de cola-barra.

El escenario CA-6 devuelve correctamente ambos conjuntos de 50 pedidos, pero ejecuta seis sentencias SQL porque las dos raíces despachan tandas separadas de ítems y productos.

- Investigá la coordinación de las lecturas de cabeceras y los cargadores existentes.
- Incorporá una comprobación explícita del objetivo de hasta cuatro consultas SQL antes de optimizar, conservando todas las aserciones funcionales existentes.
- Procurá que ambas raíces compartan una tanda de ítems y una de productos mediante coordinación por solicitud.
- No uses pausas arbitrarias, temporizadores fijos, cachés globales ni soluciones específicas para el nombre ConsultarBarra.
- Conservá la resolución bajo demanda y la autorización y validación antes de consultar servicios o cachés.
- Preservá el aislamiento de cada alias, sus filtros, límites, orden y errores.
- No introduzcas lecturas anticipadas innecesarias.
- Conservá las regresiones de DataLoader, incluida la invalidación después del COMMIT.

Repetí CA-6 varias veces con caché inicial vacía y PostgreSQL real. Registrá todas las sentencias y el desglose por tanda.

Reutilizá CA-11 de limites-consulta: profundidad 4, costo 802 y dos alias.

Confirmá CA-13 y CA-14 de dataloader-pedidos y que no aparezcan regresiones en gestión y consulta.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56.

Si no conseguís el objetivo de cuatro consultas, documentá el desvío y detenete sin afirmar su cumplimiento.

No modifiques especificaciones, SDL, límites de seguridad ni aserciones funcionales anteriores.

Marcá únicamente 4.2 si corresponde. Mantené 1.2 pendiente de confirmación de D.

Sin commits ni push. No avances a 4.3.

---

## Assistant

El RED se reprodujo: los dos alias devolvieron los datos esperados y falló solo la aserción de rendimiento, con seis sentencias frente a cuatro. Voy a coordinar la entrega de las cabeceras de `Query.pedidos` para que los cargadores existentes puedan agrupar las relaciones de ambos alias.
Las tres corridas puntuales de CA-6 dieron cuatro sentencias cada una: dos cabeceras, una tanda de ítems para 100 pedidos y una de productos para tres claves.

---

## User

Apruebo 4.2 GREEN. Ejecutá únicamente 4.3 de cola-barra.

Repetí las verificaciones con el servidor integrado, reutilizando las pruebas existentes:

- Cola-barra CA-7.
- Gestion-pedidos CA-15 a CA-25.
- Consulta-pedido CA-15 a CA-17.
- Dataloader-pedidos CA-5 a CA-7, CA-13 y CA-14.

Confirmá que la nueva coordinación de cabeceras preserve la autorización previa, la validación, la independencia de filtros y errores de cada lectura y la resolución bajo demanda.

Revisá si las pruebas existentes cubren el manejo independiente de errores de leerListadoRaiz. Si falta cobertura, informalo antes de marcar la tarea.

Confirmá el objetivo de cuatro consultas de CA-6 y las tres consultas de CA-13.

Ejecutá npm test en Docker con PostgreSQL aislado conforme a la decisión 56.

No dupliques pruebas, ni modifiques código productivo, aserciones existentes, SDL o especificaciones.

Si todas las verificaciones son suficientes y pasan, marcá únicamente 4.3 y detenete.

Mantené 1.2 pendiente de confirmación de D.

Sin commits ni push. No avances a 4.4.

---

## Assistant

Encontré una brecha de cobertura. CA-7 verifica rechazos antes de que se ejecute `leerListadoRaiz`, y CA-12 de DataLoader simula fallos de productos. Ninguna prueba existente combina dos lecturas de cabeceras en la misma tanda, con una exitosa y la otra fallida.

---

## User

Autorizo completar la cobertura faltante de leerListadoRaiz dentro de 4.3 de cola-barra.

Agregá una prueba de regresión en la suite Vitest existente de DataLoader que compruebe:

- Dos lecturas encoladas en la misma tanda del cargador real.
- Ambas lecturas se inician antes de resolver sus resultados.
- Una lectura devuelve correctamente sus pedidos.
- La otra rechaza con un error.
- Cada lectura conserva su resultado o rechazo original, sin contaminar la otra.

Usá dobles tipados y promesas controladas, sin temporizadores ni pausas artificiales.

Comprobá el coordinador directamente, sin alterar la propagación de errores definida por el SDL.

Si la implementación existente pasa, registralo como regresión verde.

No modifiques código productivo ni aserciones anteriores.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56. Confirmá también las cuatro consultas de cola-barra CA-6 y las tres de DataLoader CA-13.

Si todo pasa, marcá únicamente 4.3.

Mantené 1.2 pendiente de confirmación de D. Sin commits ni push. No avances a 4.4.

---

## Assistant

La prueba puntual pasó como regresión verde. El coordinador real inició las dos lecturas en una sola tanda, antes de liberar las promesas, y preservó tanto la lista como el objeto de error original.

---

## User

Autorizo ejecutar únicamente la tarea 4.4 de cola-barra.

Realizá las verificaciones finales en Docker con PostgreSQL aislado y usuario dedicado, respetando la decisión 56 y reutilizando la estrategia de aislamiento ya comprobada.

Ejecutá:

npm test

npm run test:seguridad

npm run check:security

npm run typecheck

npm run codegen:check

openspec validate cola-barra --strict

Usá NODE_ENV=development para la batería de seguridad según las verificaciones anteriores.

Confirmá CA-6 con hasta cuatro sentencias SQL y CA-13 de DataLoader con hasta tres. Registrá los conteos exactos de pruebas aprobadas, fallidas y canceladas, y el resultado del checklist.

Si todo pasa, marcá únicamente 4.4 y documentá los resultados en tasks.md. Cola-barra debe quedar en 11/12.

Mantené 1.2 pendiente hasta recibir la confirmación explícita de D.

No modifiques código productivo, pruebas ni contratos. Ante cualquier fallo, detenete e informá su causa.

Conservá los logs fuera del repositorio y eliminá únicamente los recursos Docker temporales propios.

Sin commits, push ni archivado. Detenete para revisión.

---

## Assistant

El pool de la aplicación confirmó que usa `origen_test` con el rol dedicado `origen_test_runner`, sin privilegios de superusuario.
`npm test` pasó con 308 pruebas Node y 391 Vitest. CA-6 registró cuatro sentencias SQL y DataLoader CA-13 registró tres. La batería de seguridad sigue en ejecución con `NODE_ENV=development`.

---

## Assistant

**Marqué únicamente 4.4. `cola-barra` quedó en 11/12.** Las seis verificaciones terminaron con código 0 en Docker, con PostgreSQL aislado y el usuario dedicado verificado según la decisión 56.

| Batería | Aprobadas | Fallidas | Canceladas |
|---|---:|---:|---:|
| `npm test` · Node | 308 | 0 | 0 |
| `npm test` · Vitest | 391 | 0 | 0 |
| `test:seguridad` · `NODE_ENV=development` | 207 | 0 | 0 |

Cola-barra CA-6 ejecutó **4 sentencias SQL** y DataLoader CA-13 ejecutó **3**. También pasaron `typecheck`, `codegen:check` y `openspec validate cola-barra --strict`.

El checklist cerró con **✔ 37/37 controles críticos**. Quedaron pendientes tres controles recomendados: `AUTH-13`, `AUTH-15` y `CFG-05`.

**1.2 sigue pendiente de confirmación explícita de D.** Solo se editó `tasks.md`. Retiré los recursos Docker temporales de la corrida y me detuve para revisión, sin commits, push ni archivado.

---

## User

Implementar exclusivamente la tarea 1.2 de cola-barra.

Confirmación contractual del integrante D, recibida el 2026-12-20:

- Referencia: PR #124 (frontend-barra).
- Alias: pendientes y enPreparacion.
- Orden: ASC.
- Límite: 50 pedidos por estado.
- Selección: id estado mesa { numero } items { cantidad producto { nombre } }.
- CA-6 y CA-7 de frontend-barra aprobados.
- No se requieren modificaciones contractuales.

Registrar la confirmación en tasks.md y recuperar la evidencia previa de disponibilidad del listado compartido, Codegen, DataLoader y reglas de límites.

Ejecutar npm test en Docker con PostgreSQL aislado según la decisión 56.

Si todas las verificaciones pasan:
- Marcar únicamente 1.2.
- Ejecutar openspec validate cola-barra --strict.
- Confirmar 12/12 tareas completadas.

Restricciones:
- No modificar código productivo, pruebas ni otras especificaciones.
- Conservar los logs fuera del repositorio.
- Eliminar únicamente los recursos Docker temporales propios.
- No realizar commits, push ni archivado.
- Detenerse para revisión manual.

---

## Assistant

La confirmación de D ya quedó registrada con la referencia al PR #124 y coincide con `ConsultarBarra`. También recuperé la evidencia del listado compartido, Codegen, DataLoader y los límites de la consulta.

---

## Assistant

**Marqué únicamente 1.2. OpenSpec confirma `cola-barra` en 12/12.** Registré la confirmación de D del 2026-12-20, con referencia al PR #124, y la evidencia del listado compartido, Codegen, DataLoader y los límites de `ConsultarBarra`.

`npm test` pasó en Docker con PostgreSQL aislado según la decisión 56: **308 pruebas Node y 391 Vitest**, con 0 fallidas y 0 canceladas. `openspec validate cola-barra --strict` también pasó.
