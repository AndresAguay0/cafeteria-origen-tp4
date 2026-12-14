# Tareas del cliente GraphQL

Cada criterio tendrá al menos una prueba cuyo nombre empiece con su CA-N. Registrar cada rojo y su verde en commits separados, en ese orden, con autorización y el trailer del agente cuando corresponda. No modificar pruebas para lograr el verde. Si un criterio es incorrecto, corregir primero la especificación en un commit propio.

## 1. Preparación

- [ ] 1.1 Confirmar la aprobación grupal del PR de `spec: cliente-graphql` y verificar que la rama de implementación parte de la especificación aprobada.
- [ ] 1.2 Pendiente con E antes del primer rojo. Confirmar ruta, extensión y descubrimiento de las pruebas del cliente con Vitest. Verificar que `npm test` corre unitarios, resolvers e integración sin Docker, con base en memoria o de prueba (consigna, pág. 10). Registrar también la línea de base de `AGENTS.md` con `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Resolver con el equipo cualquier fallo previo.

## 2. Solicitud y respuesta exitosa

- [ ] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4 y CA-5. Cargar el script aislado, comprobar que solo publica `globalThis.consultar`, simular `fetch` y restaurar los globales. Verificar que fallan por falta del cliente o del comportamiento pedido y registrar la salida de Vitest.
- [ ] 2.2 Verde — CA-1, CA-2, CA-3, CA-4 y CA-5. Exponer solo `globalThis.consultar(operacion, variables)` con auxiliares privadas en `src/public/js/graphql.js`, enviar el POST JSON con sesión del mismo origen y devolver `data`. Verificar los cinco criterios con Vitest y ejecutar `npm test`.

## 3. Errores GraphQL y privacidad

- [ ] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9 y CA-12. Probar errores con HTTP 200, 400 y 405, datos parciales, primer error, instancias de `Error`, conservación de un mensaje simulado distinto del predeterminado, mensajes inválidos con código esperado y códigos internos, desconocidos o ausentes con detalles técnicos. Registrar los fallos de Vitest y comprobar que siguen pasando los casos de éxito.
- [ ] 3.2 Verde — CA-6, CA-7, CA-8, CA-9 y CA-12. Priorizar los errores sobre el estado HTTP y los datos. Usar `Error` con `extensions.code`, conservar mensajes públicos válidos y aplicar los respaldos de CA-12. Verificar que se conserva el código esperado incluso con mensaje inválido, la ausencia de detalles del servidor y `npm test` en verde.

## 4. Red y respuestas inválidas

- [ ] 4.1 Rojo — CA-10 y CA-11. Simular fallos de red, JSON inválido, estructuras incorrectas y HTTP no exitoso sin errores GraphQL. Comprobar `instanceof Error`, el mensaje de respaldo y la ausencia de `extensions`. Registrar qué aserciones fallan en Vitest.
- [ ] 4.2 Verde — CA-10 y CA-11. Rechazar con `Error` y el mensaje local correspondiente sin `extensions` ni causa original. Comprobar con Vitest los rechazos exactos y ejecutar `npm test`.

## 5. Verificación conjunta

- [ ] 5.1 Verificar que `npm test` incluye los doce criterios, que `npm run test:seguridad` pasa y que `npm run check:security` termina en ✔. Registrar resultados en el PR y señalar para revisión sesión, validación de respuestas y manejo de errores.

La integración real de `yo` requiere el endpoint y el resolver de B. Coordinarla en la migración de sesión. La revisión de `textContent`, del estado de cada pantalla y de las excepciones REST corresponde a las migraciones posteriores.
