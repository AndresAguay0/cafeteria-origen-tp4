# Tareas de gestión de pedidos

Requerir aprobación manual antes de implementar cada cambio. Seguir el orden de AGENTS.md (spec, test en rojo, funcionalidad en verde y refactorización si corresponde). Crear un test por criterio con nombre «CA-N: comportamiento». Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Registrar los fallos esperados en RED y conservar las regresiones que ya pasen. Nunca modificar pruebas para hacerlas pasar.

## 1. Preparación

- [x] 1.1 Confirmar aprobación y acordar los contratos del listado y del adaptador de Pedido. Acordar el orden descendente de referencia (decisión 50). La incorporación de `orden` y el soporte de `ASC` corresponden a `cola-barra` y no condicionan el inicio del TDD ni el cierre independiente de gestión. Identificar qué componentes están disponibles y comenzar TDD con dobles de prueba para los faltantes sin esperar a que termine consulta-pedido. Registrar la línea de base de los comandos del grupo 6 y la estrategia para aislar y restaurar datos sin vaciar tablas compartidas.

## 2. Autorización previa al listado

- [x] 2.1 RED para CA-1, CA-2, CA-3 y CA-4. Incluir las pruebas en npm test. Con un doble del listado y una mesa de prueba aislada comprobar ambas rutas, roles, alias, fragmentos, listas vacías y propagación de null. Citar autorizacion-rol CA-1 a CA-5 y CA-17 a CA-19.
- [x] 2.2 GREEN para CA-1, CA-2, CA-3 y CA-4. Integrar requerirRol en ambos campos antes de delegar y mantener la protección de Pedido.cliente. Verificar que el doble solo recibe llamadas autorizadas y que Mesa.pedidos toma la mesa del padre.

## 3. Listado real compartido

- [x] 3.1 RED para CA-5, CA-6, CA-7, CA-8 y CA-9. Preparar dos mesas y retiros, comparar filtros nulos, extremos de mesa, los cinco estados y combinaciones. Para CA-9 comparar ambos listados con iguales filtros y límite efectivo, omitiendo `orden` en la raíz. Usar ID de distinta longitud y verificar el orden numérico descendente. Probar el contrato del servicio sin depender de la consulta pública. Contrastar el mapeo con consulta-pedido CA-3.
- [x] 3.2 RED para CA-10, CA-11, CA-12, CA-13, CA-14 y CA-27. Usar más de 100 coincidencias aisladas, inspeccionar SQL y parámetros, comprobar importes históricos y simular un estado desconocido. Para CA-10 y CA-11 verificar los mayores ID numéricos coincidentes en orden descendente, omitiendo `orden` en la raíz. Ejecutar cada variante por separado con selecciones mínimas `pedidos(...) { id }` y `pedido(id: ...) { mesa { pedidos(...) { id } } }` para respetar el costo máximo de 1000 por operación (decisión 49). Registrar también el contrato previo de GET y PATCH.
- [x] 3.3 GREEN para CA-5, CA-6, CA-7, CA-8, CA-9, CA-10, CA-11 y CA-12. Normalizar y validar argumentos, usar el mapeo bidireccional compartido y conectar Query.pedidos al listado parametrizado. Aplicar filtros, ordenar por ID numérico y finalmente limitar. Conservar `DESC` como orden predeterminado de la raíz y fijo en `Mesa.pedidos` (decisión 50). Repetir CA-3 y CA-4 con el servicio real. Dejar disponible la misma operación para Mesa.pedidos.
- [x] 3.4 GREEN para CA-13, CA-14 y CA-27. Usar el adaptador común para el detalle histórico por lote y el error de lectura de estados desconocidos. Aportar las piezas compartidas que falten sin duplicar las de consulta-pedido (tarea 3.4). Comprobar la parametrización de mesa, estado, límite e identificadores, la ausencia de consultas por fila y la compatibilidad REST, incluido el orden descendente sin límite GraphQL implícito. La verificación de las variantes de dirección SQL corresponde a [cola-barra CA-5](../cola-barra/specs/cola-barra/spec.md). Reservar DataLoader, caché y pruebas específicas para la funcionalidad 10.

## 4. Autorización y validación de la mutación

- [x] 4.1 RED para CA-15, CA-16, CA-17 y CA-19. Citar autorizacion-rol CA-14 y CA-15. Verificar denegación antes del servicio, identificadores inválidos y errores de coerción sin alteraciones persistidas.
- [x] 4.2 GREEN para CA-15, CA-16, CA-17 y CA-19. Proteger el resolver con requerirRol, validar con Zod y traducir argumentos. Verificar los rechazos con el servicio aislado antes de habilitar escrituras.

## 5. Transiciones atómicas

- [x] 5.1 RED para CA-18, CA-20, CA-21, CA-22 y CA-23. Citar autorizacion-rol CA-16. Comprobar ausencia, cuatro cambios permitidos, 21 pares rechazados y estado de origen desconocido. Comparar filas antes y después. Para CA-20 pedir en cada paso todos los campos del escenario y contrastar la respuesta con el pedido original tras cambiar el precio y desactivar un producto. Verificar los unitarios en la base y los subtotales en la respuesta.
- [x] 5.2 RED para CA-24. Sincronizar dos solicitudes en conexiones distintas contra el mismo pedido pendiente. Confirmar que se solapan sin depender de pausas fijas. Exigir un éxito, un BAD_USER_INPUT y persistencia exclusiva de la transición ganadora.
- [x] 5.3 RED para CA-25 y CA-26. Inspeccionar los parámetros, provocar un fallo entre escritura y confirmación y comprobar reversión, liberación del bloqueo y mensajes fijos para cada código.
- [ ] 5.4 GREEN para CA-18, CA-20, CA-21, CA-22, CA-23 y CA-24. Implementar en el servicio una transacción con bloqueo de fila, validación del estado vigente, actualización parametrizada y liberación segura. Validar el origen con el reconocimiento común de estados y rechazar los desconocidos sin escribir. Conectar la mutación y resolver CA-20 con la fila actualizada y el adaptador compartido. Verificar cada respuesta completa, la matriz de transiciones y la competencia entre preparación y cancelación.
- [ ] 5.5 GREEN para CA-25, CA-26 y CA-27. Verificar la reversión con otra conexión, integrar formatError y comprobar que los errores no exponen detalles internos. Repetir GET y PATCH y documentar en el PR el riesgo de elusión de permisos y transiciones.

## 6. Integración con consulta-pedido y verificación integral

Estas comprobaciones pueden comenzar en cuanto estén disponibles las piezas indicadas, sin esperar a completar los demás grupos.

- [ ] 6.1 RED para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Al disponer del resolver de Mesa.pedidos y del listado, repetir la integración sin dobles con dos mesas (consulta-pedido CA-17, tarea 4.3). Para CA-9 comparar contenido y orden descendente con iguales filtros y límite efectivo. Al disponer del adaptador, contrastar estados, errores de lectura y detalle histórico entre consulta pública, listados y mutación.
- [ ] 6.2 GREEN para CA-1, CA-2, CA-3, CA-4, CA-8, CA-9, CA-13, CA-14 y CA-20. Verificar la conexión única de Mesa.pedidos al servicio compartido (consulta-pedido tarea 4.4), el aislamiento por mesa, la conservación de los argumentos `estado` y `limit`, el orden descendente fijo por mesa y el uso del mismo adaptador en las tres operaciones. Confirmar los rechazos de consulta-pedido CA-15 y CA-16.
- [ ] 6.3 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 27 criterios, las regresiones funcionales y los tipos en verde.
- [ ] 6.4 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Comprobar la batería en verde y el cierre con ✔. Comparar con la línea de base y señalar validación, permisos, errores y concurrencia para revisión.
