---
name: run-tests
description: Usar cuando haya que ejecutar, agregar o arreglar tests del proyecto GraphQL de Cafetería Origen
---

1. Ejecutá `docker compose exec app npm test` y leé la salida completa.
2. Si un test falla, leé el error y el test antes de tocar código.
3. Arreglá el código, no el test. Si el test está mal, explicá por qué y corregí primero la spec, en un commit propio.
4. Nunca modifiques un test para que pase.
5. Si agregás un test, su nombre cita el criterio: `CA-N: descripción`.
6. Terminá corriendo `npm test` de nuevo y mostrá el resultado.
7. Para la batería de seguridad, usá `npm run test:seguridad` y para el checklist, `npm run check:security`.