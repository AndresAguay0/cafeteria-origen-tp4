# Tareas de cobertura de regresión

La protección ya existe. Antes de empezar, obtener aprobación grupal en el PR de especificación para los criterios y la excepción al rojo-verde. Ejecutar `npm test` en Compose antes de tildar tareas.

## 1. Preparar el aislamiento de los tests

- [ ] 1.1 Preparar para CA-25 a CA-28 el hijo Node por caso con entorno previo a los imports, Supertest y la aplicación real.
- [ ] 1.2 Verificar el intercambio JSON por IPC, los plazos, el cierre y la distinción entre fallos de infraestructura y respuestas HTTP.

## 2. Agregar un test por criterio en tests/seguridad-graphql.test.ts

- [ ] 2.1 `CA-25: rechaza introspección del esquema en producción` — verificar HTTP 400, tipo JSON y errores fijos sin filtraciones para `__schema`.
- [ ] 2.2 `CA-26: rechaza introspección de tipos en producción` — verificar el mismo contrato completo para `__type`.
- [ ] 2.3 `CA-27: permite introspección estándar en desarrollo` — verificar HTTP 200, ausencia de errores, raíz y tipos con la consulta estándar.
- [ ] 2.4 `CA-28: permite consultas ordinarias en producción` — verificar HTTP 200 y el JSON exacto de `__typename`.

## 3. Registrar la primera ejecución

- [ ] 3.1 Ejecutar `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts` y registrar el resultado inicial por criterio.
- [ ] 3.2 Ejecutar `docker compose exec app npm run test:seguridad` y registrar salida, totales y fallos iniciales.
- [ ] 3.3 Investigar cualquier resultado inesperado sin modificar tests para que pasen. Si hay un incumplimiento real, detenerse antes de tocar producción y acordar la corrección mediante TDD rojo-verde. Si la especificación es incorrecta, corregirla primero en un commit propio.
- [ ] 3.4 Si todo pasa inicialmente, registrar el verde y proponer `test: introspeccion-produccion (regresión)` sin commit vacío de producción según la excepción aprobada. No fabricar un rojo desactivando la protección, falseando expectativas ni provocando fallos de infraestructura.

## 4. Descartar regresiones

- [ ] 4.1 Ejecutar `docker compose exec app npm test`.
- [ ] 4.2 Ejecutar `docker compose exec app npm run check:security` y comprobar el cierre con ✔.
- [ ] 4.3 Ejecutar `docker compose exec app npm run typecheck`.
- [ ] 4.4 Registrar comandos, códigos de salida y resultados finales junto a la primera ejecución. Comprobar que no hay regresiones ni cambios fuera del alcance.
