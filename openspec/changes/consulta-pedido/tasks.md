# Tareas de consulta-pedido

Requerir aprobación manual antes de implementar cada cambio. Seguir AGENTS.md con spec, test en rojo y funcionalidad en verde. Un test por criterio con nombre que empiece por `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Registrar los fallos esperados en RED y conservar las regresiones que ya pasen. Nunca modificar pruebas para hacerlas pasar.

## 1. Preparación

- [x] 1.1 Confirmar aprobación en el PR y disponibilidad de Apollo, tipos generados, contexto y controles de rol. Registrar el resultado inicial de los comandos del grupo 5. Usar datos aislados y restaurarlos sin vaciar tablas compartidas.

## 2. Privacidad antes de la consulta pública

- [x] 2.1 RED para CA-12, CA-13 y CA-14. Incluir en npm test un pedido aislado con y sin nombre, sin conectar aún Query.pedido al servicio. Comprobar el campo con alias sin sesión y con cada rol. Citar CA-6 a CA-9 de autorizacion-rol y registrar cualquier exposición indebida.
- [x] 2.2 GREEN para CA-12, CA-13 y CA-14. Registrar Pedido.cliente con tieneRol. Verificar null sin errores para visitantes y CLIENTE y el valor guardado para BARISTA, MOZO y ADMIN. Exigir estos resultados antes de habilitar la lectura pública.

## 3. Consulta pública y compatibilidad

- [x] 3.1 RED para CA-4, CA-5, CA-6, CA-8 y CA-18. Probar ausencia, coerción, fallo simulado y REST. Para CA-5 observar únicamente SQL de cabecera, ítems y productos del pedido. Excluir consultas de infraestructura ajenas al pedido. Preparar la comprobación por HTTP de CA-12, CA-13 y CA-14 con un pedido existente.
- [x] 3.2 GREEN para CA-4, CA-5, CA-6, CA-8 y CA-18. Conectar Query.pedido con el control de cliente ya registrado, validar antes de obtenerConItems, conservar null ante ausencia y aplicar formatError. Verificar CA-12, CA-13 y CA-14 desde la primera respuesta pública y comprobar REST. Registrar la exposición REST de cliente para revisión del equipo.
- [x] 3.3 RED para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Consultar por HTTP, comparar importes tras modificar y desactivar productos y observar los parámetros y el número de lecturas para líneas distintas y repetidas.
- [x] 3.4 GREEN para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11. Mapear estados, mesa y fecha, cargar productos por lote parametrizado incluyendo inactivos y usar importes guardados. Verificar que no haya consultas por ítem y repetir las pruebas de privacidad y REST. Reservar DataLoader, su caché por solicitud y sus pruebas específicas para la funcionalidad 10.

## 4. Acceso anidado y dependencia de gestión de pedidos

- [x] 4.1 RED para CA-15, CA-16 y CA-17. Citar CA-17 a CA-19 de autorizacion-rol. Usar fragmentos y un doble del listado compartido. Comprobar códigos, propagación hasta mesa y ausencia de llamadas sin permiso. Verificar la delegación para los tres roles autorizados con dos mesas.
- [x] 4.2 GREEN para CA-15, CA-16 y CA-17. Aplicar requerirRol antes de delegar la mesa y los argumentos. Verificar con el doble que solo el personal recibe los pedidos de la mesa y se conservan los campos hermanos. Dejar el listado, filtros y límites a gestión de pedidos.
- [x] 4.3 RED para CA-17 cuando esté disponible el listado de gestión de pedidos. Repetir el escenario con el servicio real y verificar la integración pendiente para las dos mesas.
- [ ] 4.4 GREEN para CA-17 tras disponer de esa dependencia. Conectar el servicio compartido sin duplicar su lógica y comprobar los resultados por mesa y los rechazos de CA-15 y CA-16.

## 5. Integración

- [ ] 5.1 Ejecutar `docker compose exec app npm test` y `docker compose exec app npm run typecheck`. Confirmar los 18 criterios, la suite funcional y los tipos en verde.
- [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Verificar la batería en verde y el cierre con ✔. Comparar con el estado inicial y señalar validación, permisos y errores para revisión.
