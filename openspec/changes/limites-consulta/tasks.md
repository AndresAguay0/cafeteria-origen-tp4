# Tasks

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite fuera del repo. Esperado: todo en verde.
- [x] 1.2 Crear `tests/seguridad-limites-consulta.test.ts` con la app de prueba del design (sección 7) y agregarlo a `test:seguridad` en `package.json`. En el mismo paso, agregarlo a `security` y a `root` en `tests/vitest/fixtures/approved-node-selections.json`. Reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que el script ejecute el archivo y que CA-2 de `infra-testing` siga en verde.

Los tests se verifican con `docker compose exec app node --import tsx --test tests/seguridad-limites-consulta.test.ts`. No vale un rojo por un error de carga o de tipos.

- [x] 1.3 Test: `CA-1: acepta una operación de profundidad 6`. Pasa desde el principio.
- [x] 1.4 Test (rojo): `CA-2: rechaza una operación de profundidad 7 con BAD_USER_INPUT`. Verificar que falle porque la operación se ejecuta.
- [x] 1.5 Test (rojo): `CA-3: los campos dentro de fragmentos cuentan para la profundidad`. Verificar que falle porque la operación se ejecuta.
- [x] 1.6 Test: `CA-4: acepta una operación de costo 1000`. Pasa desde el principio.
- [x] 1.7 Test (rojo): `CA-5: rechaza una operación de costo 1001 con TOO_MANY_REQUESTS`. Comprueba también el HTTP 429. Verificar que falle porque la operación se ejecuta.
- [x] 1.8 Test (rojo): `CA-6: un limit omitido o null cuenta como 50`. Verificar que fallen los dos primeros casos.
- [x] 1.9 Test (rojo): `CA-7: el costo usa el valor de las variables en cada petición`. Las peticiones van a la misma app y con el mismo documento. Verificar que falle el caso de `limit` 100.
- [x] 1.10 Test (rojo): `CA-8: cada uso de un fragmento suma su costo`. Verificar que falle el caso de 4 alias.
- [x] 1.11 Test (rojo): `CA-9: un limit fuera de rango no baja el costo ni cambia su error`. Los casos de `resenas` usan la app real y pasan desde el principio. Verificar que falle el caso de `limit` -1000.
- [x] 1.12 Test: `CA-10: las consultas del panel pasan los dos límites`. Un caso por consulta y por `limit`, que informa su nombre. Pasa desde el principio.
- [x] 1.13 Test: `CA-11: la consulta de la barra pasa los dos límites`. Pasa desde el principio.
- [x] 1.14 Test: `CA-12: la consulta estándar de introspección pasa los dos límites`. Usa `getIntrospectionQuery()` y comprueba antes que `NODE_ENV` sea `development`. Pasa desde el principio.
- [x] 1.15 Test (rojo): `CA-13: agregar introspección no evita los límites`. Verificar que fallen los dos casos.
- [x] 1.16 Test (rojo): `CA-14: los rechazos por profundidad y costo usan su mensaje fijo`. Verificar que falle porque las respuestas no tienen errores.
- [x] 1.17 Test: `CA-15: los demás TOO_MANY_REQUESTS conservan su mensaje`. Pasa desde el principio.
- [x] 1.18 Test (rojo): `Dec. 49: los límites recorren cada fragmento una sola vez`. Usa 25 fragmentos en los que cada uno usa dos veces el siguiente, y comprueba que el rechazo por costo tarde menos de 1 segundo. Verificar que falle porque la operación no se rechaza.

## 2. Implementación

- [ ] 2.1 Crear `src/graphql/maximaProfundidad.ts` y agregar la regla a `validationRules` en `src/graphql/servidor.ts`. Verificar que CA-1, CA-2 y CA-3 pasen.
- [ ] 2.2 Crear `src/graphql/maximoCosto.ts` con `MAXIMO_COSTO`, `ErrorCosto`, el cálculo y el plugin, y agregarlo a `plugins` en `src/graphql/servidor.ts`. Verificar que CA-4 a CA-13 y la dec. 49 pasen.
- [ ] 2.3 En `formatError` (`src/graphql/seguridad.ts`), responder "La consulta supera el costo permitido." para `ErrorCosto`. Verificar que CA-14 y CA-15 pasen, y que los tests de la dec. 30 en `tests/autorizacion.test.ts` sigan en verde sin modificarlos.

## 3. Verificación final

- [ ] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos nuevos y modificados.
- [ ] 3.2 Correr `docker compose exec app npm test`. Esperado: los mismos tests que en 1.1, en verde.
- [ ] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: los tests de 1.1 más los 16 de este change, en verde. Comparar por nombre: no se pierde ni cambia de estado ninguno.
- [ ] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔.
- [ ] 3.5 Reiniciar con `docker compose restart app` y verificar en el servidor real que la operación de CA-5 responda 429 con su mensaje y la de CA-2 responda 400.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: limites-consulta`: dec. 49, proposal, specs, design y tareas.
  2. `test: limites-consulta (rojo)`: la suite nueva, `package.json` y `approved-node-selections.json`.
  3. `feat: limites-consulta (verde)`: grupo 2.
- En el PR, indicar que el change toca validación y errores, qué tests pasan desde el principio y que se actualizó la referencia de suites de `infra-testing`.
- Avisar a Alesio el costo de los listados con `limit` 100 (design, Risks).

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 (pasa desde el principio) | 2.1 |
| CA-2 | 1.4 | 2.1 |
| CA-3 | 1.5 | 2.1 |
| CA-4 | 1.6 (pasa desde el principio) | 2.2 |
| CA-5 | 1.7 | 2.2 |
| CA-6 | 1.8 | 2.2 |
| CA-7 | 1.9 | 2.2 |
| CA-8 | 1.10 | 2.2 |
| CA-9 | 1.11 | 2.2 |
| CA-10 | 1.12 (pasa desde el principio) | 2.2 |
| CA-11 | 1.13 (pasa desde el principio) | 2.2 |
| CA-12 | 1.14 (pasa desde el principio) | 2.2 |
| CA-13 | 1.15 | 2.2 |
| CA-14 | 1.16 | 2.3 |
| CA-15 | 1.17 (pasa desde el principio) | 2.3 |
