# Tareas de cobertura de regresión

La protección ya existe. Antes de empezar, obtener aprobación grupal en el PR de especificación para los criterios y la excepción al rojo-verde. Ejecutar `npm test` en Compose antes de tildar tareas.

## 1. Preparar el aislamiento de los tests

- [x] 1.1 Preparar para CA-25 a CA-28 el hijo Node por caso con entorno previo a los imports, Supertest y la aplicación real.
- [x] 1.2 Verificar el intercambio JSON por IPC, los plazos, el cierre y la distinción entre fallos de infraestructura y respuestas HTTP.

## 2. Agregar un test por criterio en tests/seguridad-graphql.test.ts

- [x] 2.1 `CA-25: rechaza introspección del esquema en producción` — verificar HTTP 400, tipo JSON y errores fijos sin filtraciones para `__schema`.
- [x] 2.2 `CA-26: rechaza introspección de tipos en producción` — verificar el mismo contrato completo para `__type`.
- [x] 2.3 `CA-27: permite introspección estándar en desarrollo` — verificar HTTP 200, ausencia de errores, raíz y tipos con la consulta estándar.
- [x] 2.4 `CA-28: permite consultas ordinarias en producción` — verificar HTTP 200 y el JSON exacto de `__typename`.

## 3. Registrar la primera ejecución

- [x] 3.1 Ejecutar `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts` y registrar el resultado inicial por criterio.
- [x] 3.2 Ejecutar `docker compose exec app npm run test:seguridad` y registrar salida, totales y fallos iniciales.
- [x] 3.3 Investigar cualquier resultado inesperado sin modificar tests para que pasen. Si hay un incumplimiento real, detenerse antes de tocar producción y acordar la corrección mediante TDD rojo-verde. Si la especificación es incorrecta, corregirla primero en un commit propio.
- [x] 3.4 Si todo pasa inicialmente, registrar el verde y proponer `test: introspeccion-produccion (regresión)` sin commit vacío de producción según la excepción aprobada. No fabricar un rojo desactivando la protección, falseando expectativas ni provocando fallos de infraestructura.

## 4. Descartar regresiones

- [x] 4.1 Ejecutar `docker compose exec app npm test`.
- [x] 4.2 Ejecutar `docker compose exec app npm run check:security` y comprobar el cierre con ✔.
- [x] 4.3 Ejecutar `docker compose exec app npm run typecheck`.
- [x] 4.4 Registrar comandos, códigos de salida y resultados finales junto a la primera ejecución. Comprobar que no hay regresiones ni cambios fuera del alcance.

## Evidencia de ejecución

La imagen anterior omitía dos archivos en las selecciones de Node. Seguridad pasó 141/141 (salida 0) y `npm test` terminó con salida 1 (Node 172/172, Vitest 293/300). Se detuvo la sesión antes de editar. Tras actualizar la imagen de app, los siete fallos de infraestructura dejaron de reproducirse en la línea base de `c98de81`.

| Etapa | Comando | Resultado | Salida |
| --- | --- | --- | --- |
| Base | `docker compose exec app npm run test:seguridad` | 156/156 | 0 |
| Base | `docker compose exec app npm test` | Node 181/181, Vitest 300/300 | 0 |
| Primera | `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts` | 21 existentes y 4 nuevos, 25/25 | 0 |
| Primera | `docker compose exec app npm run test:seguridad` | 160/160, incluidos CA-25 a CA-28 | 0 |

Los cuatro criterios pasaron de entrada, sin fallos de infraestructura del auxiliar. Resultados comprobados por las aserciones en la primera ejecución:

| Criterio | Entorno | HTTP | Respuesta verificada |
| --- | --- | --- | --- |
| CA-25 | production | 400 | `__schema` devolvió solo `errors` en `application/json`. |
| CA-26 | production | 400 | `__type` devolvió solo `errors` en `application/json`. |
| CA-27 | development | 200 | Introspección estándar sin `errors`, raíz `Query` y objeto `Query` en los tipos. |
| CA-28 | production | 200 | Exactamente `{"data":{"__typename":"Query"}}`. |

En ambos rechazos la lista no estaba vacía y cada elemento coincidió exactamente con `{"message":"Los datos enviados no son válidos.","extensions":{"code":"BAD_USER_INPUT"}}`. La comparación completa excluye datos del esquema, sugerencias, trazas y claves adicionales.

El auxiliar vive en `tests/` junto a los tests de Node, incluido en TypeScript estricto y fuera del patrón `*.test.ts`. Cada caso recibió un único mensaje IPC y esperó el cierre natural de su hijo con salida 0. Se revisaron los plazos de 5 s para Supertest, 20 s para el hijo y 2 s de gracia. No se provocaron bloqueos ni cierres forzados.

## Verificación final

| Comando | Resultado | Salida |
| --- | --- | --- |
| `docker compose exec app npm test` | Node 181/181, Vitest 300/300 | 0 |
| `docker compose exec app npm run test:seguridad` | 160/160, sin omisiones | 0 |
| `docker compose exec app npm run check:security` | ✔ 37/37 críticos. Recomendados pendientes AUTH-13, AUTH-15 y CFG-05. | 0 |
| `docker compose exec app npm run typecheck` | Ambos proyectos TypeScript válidos | 0 |
| `cmd.exe /c openspec validate introspeccion-produccion --strict` | Cambio válido | 0 |
| `git diff --check` | Sin observaciones | 0 |

Se revisó el contenedor con `docker compose exec app ps -o pid,ppid,comm` y `docker compose exec app ps -o stat,comm` (salidas 0). Al repetir el comando del archivo aislado (25/25, salida 0) quedó el mismo único Node del servicio y se mantuvieron 266 entradas zombi de esbuild. No se determinó su origen. Ningún hijo Node quedó en ejecución.

Verde inicial de la protección existente. Se conservaron producción, SDL y aserciones previas. No hubo incumplimientos del contrato que requirieran corrección. Se propone `test: introspeccion-produccion (regresión)` tras revisión humana, sin commit de producción.
