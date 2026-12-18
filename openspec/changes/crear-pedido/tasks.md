# Tasks

Requerir aprobación manual antes de implementar. Respetar el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Escribir un test por criterio con prefijo `CA-N:`. Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Si un test es incorrecto, corregir primero la especificación en un commit propio.

En cada ciclo ejecutar primero los tests y completar el verde antes de avanzar. Conservar como regresión todo caso que ya pase, sin provocar fallos artificiales. En cada rechazo de entrada de GraphQL comprobar BAD_USER_INPUT, mensaje fijo y ausencia de escrituras.

## 1. Preparación

- [x] 1.1 Confirmar en el PR la aprobación de la especificación y las cuatro decisiones de design.md. Verificar que POST /graphql responda a `{ __typename }` con Query y estén disponibles Zod, los tipos generados y PostgreSQL.
- [x] 1.2 Registrar la línea de base de los cuatro comandos de la sección 7, incluidas las pruebas REST de pedidos y seguridad. Identificar cualquier fallo previo al ciclo RED.
- [x] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.

## 2. Creación mínima y coerción

- [x] 2.1 Test (rojo) CA-1. Con un producto activo, verificar que falle la creación para retirar sin sesión por falta de comportamiento de la mutación. Descartar fallos de infraestructura.
- [x] 2.2 Implementar (verde) CA-1. Conectar la mutación tipada con Zod y el servicio para un ítem, guardar opcionales ausentes como NULL y mapear abierto a PENDIENTE. Verificar ID, fecha, estado y ausencia de errores. Repetir CA-19 y CA-20.
- [x] 2.3 Verificación de integración CA-11. Enviar 1.5 y "2" mediante variables y comprobar BAD_USER_INPUT, mensaje fijo y cero escrituras. Conservar el resultado verde. Si falla antes del resolver, revisar el registro de formatError en servidor-graphql y documentar el bloqueo sin modificar otra funcionalidad.

## 3. Límites de la entrada

- [x] 3.1 Test (rojo) CA-7 y CA-8. Enviar cero y 21 renglones. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 3.2 Implementar (verde) CA-7 y CA-8. Validar de 1 a 20 ítems. Confirmar que pasen los casos anteriores y los del ciclo.
- [x] 3.3 Test (rojo) CA-9 y CA-10. Enviar cantidades negativas, 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 3.4 Implementar (verde) CA-9 y CA-10. Validar enteros de 1 a 20 por ítem. Confirmar que pasen los casos anteriores y los del ciclo.
- [x] 3.5 Test (rojo) CA-15. Enviar IDs no numéricos, no positivos, decimales y fuera de INTEGER. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 3.6 Implementar (verde) CA-15. Validar el ID positivo antes del acceso a PostgreSQL sin truncar decimales. Confirmar que pasen los casos anteriores y los del ciclo.

## 4. Mesa y cliente

- [x] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 4.2 Implementar (verde) CA-2, CA-5 y CA-12. Validar el rango, guardar mesa como texto y resolver numero y cliente con los permisos vigentes. Confirmar que pasen los casos anteriores y los del ciclo.
- [x] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y nombres vacíos, en blanco o de 101 caracteres. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 4.4 Implementar (verde) CA-3, CA-4, CA-13 y CA-14. Aceptar opcionales independientes, validar cliente y conservar la lectura autorizada. Confirmar que pasen los casos anteriores y los del ciclo.

## 5. Productos e importes

- [x] 5.1 Test (rojo) CA-16 y CA-17. Solicitar un producto ausente junto a uno válido y un inactivo en otro pedido. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y rechazar el pedido completo ante faltantes. Confirmar que pasen los casos anteriores y los del ciclo.
- [x] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 5.4 Implementar (verde) CA-21. Reutilizar calcularPrecio por producto, guardar precios unitarios y verificar subtotales 10040 y 2500 y total 12540. Confirmar que pasen los casos anteriores y los del ciclo.
- [x] 5.5 Test (rojo) CA-18 y CA-6. Probar el mismo producto con cantidades 20 y 1 y el máximo de 20 renglones de 20 unidades. Verificar el fallo del comportamiento pendiente con npm test.
- [x] 5.6 Implementar (verde) CA-18 y CA-6. Conservar cada renglón al reconstruir desde la lectura en bloque. Verificar las dos filas repetidas, el total 52500 y el caso máximo. Confirmar que pasen los casos anteriores y los del ciclo.

## 6. Atomicidad

- [ ] 6.1 Test (rojo) CA-22. Simular un fallo al insertar el segundo ítem y comprobar desde otra conexión si quedan filas parciales. Restaurar la simulación al terminar. Verificar el fallo del comportamiento pendiente con npm test.
- [ ] 6.2 Implementar (verde) CA-22. Usar una conexión para lectura y escrituras, con COMMIT o ROLLBACK y liberación garantizada. Comprobar cero filas nuevas, INTERNAL_SERVER_ERROR sin detalles internos y repetir CA-21. Confirmar que pasen los casos anteriores y los del ciclo.

## 7. Verificación final

- [ ] 7.1 Ejecutar `docker compose exec app npm test` y confirmar los 22 criterios y la suite funcional en verde.
- [ ] 7.2 Ejecutar `docker compose exec app npm run test:seguridad` y verificar que pase toda la batería.
- [ ] 7.3 Ejecutar `docker compose exec app npm run check:security` y confirmar el ✔ final.
- [ ] 7.4 Ejecutar `docker compose exec app npm run typecheck` sin errores. Resumir en el PR validación, permisos, errores, atomicidad y compatibilidad REST.
