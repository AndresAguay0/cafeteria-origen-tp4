# Tasks

## 1. Preparación

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y anotar en el PR los totales y los nombres de los tests que pasan, por suite.
  - Totales: npm test 54/54, test:seguridad 43/43, check:security 37/37 críticos y 3 recomendados (AUTH-13, AUTH-15, CFG-05).
  - Esperado, con `servidor-graphql` ya mergeado: `npm test` 54 de 54, `test:seguridad` 43 de 43, y `check:security` en ✔ con 37/37 críticos.
  - Si los totales no coinciden, anotar los que salgan y seguir: lo que importa es que en 4.3 no se pierda ninguno.
- [x] 1.2 Confirmar que `servidor-graphql` está mergeado en la rama del change:
  - Verificado: MAXIMO_ALIAS = 5 en maximoAlias.ts (línea 8), csrfPrevention en servidor.ts (línea 43) y crearApp en app.ts (línea 37).
  - `grep -n "export const MAXIMO_ALIAS" src/graphql/maximoAlias.ts` muestra `MAXIMO_ALIAS = 5`.
  - `grep -n "csrfPrevention: true" src/graphql/servidor.ts` muestra la línea.
  - `grep -n "export function crearApp" src/app.ts` muestra la función.

  Si falta alguna, no se sigue: este change depende de `servidor-graphql`.
- [x] 1.3 Agregar Zod (aprobado por el grupo, design, Open Questions): `npm install --save-exact zod` en el host, y reconstruir con `docker compose up -d --build`. Verificar:
  - Instalado zod@4.6.7 (versión exacta, sin ^). npm audit: solo los tres avisos aceptados de la dec. 37, sin avisos nuevos. Las advertencias install-scripts vienen de esbuild y @apollo/protobufjs, no de zod.
  - `docker compose exec app npm ls zod --depth=0` muestra la versión instalada, y en `package.json` figura sin `^`.
  - `docker compose exec app npm audit` no muestra avisos nuevos respecto de los tres aceptados en la dec. 37. Si aparece uno, no se sigue: se revisa con el grupo.
- [x] 1.4 Crear vacíos `tests/sesion.test.ts`, `tests/seguridad-sesion-graphql.test.ts` y `tests/seguridad-sesion-limite.test.ts`. Agregar el primero al script `test` y los otros dos a `test:seguridad` en `package.json`, y reconstruir con `docker compose up -d --build`. Verificar que `npm test` y `npm run test:seguridad` los ejecuten: aparecen en la salida, y con los archivos vacíos `npm test` pasa a 55 (suma `tests/sesion.test.ts`) y `test:seguridad` a 45 (suman los dos archivos nuevos), porque Node cuenta un archivo sin tests como un test que pasa. Esas entradas desaparecen cuando cada archivo tenga su primer test.
  - Verificado con los archivos vacíos: npm test 55/55, test:seguridad 45/45. La base de la 1.1 se mantiene: ningún test cambió de estado; las entradas extra son los archivos vacíos.

## 2. Tests en rojo

Los tests en rojo se verifican corriendo cada archivo directamente, sin reconstruir la imagen:
- `docker compose exec app node --import tsx --test tests/sesion.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-sesion-graphql.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-sesion-limite.test.ts`

Hoy la app real no tiene resolvers: `login` y `logout` devuelven `null` en un campo no nulo, y `yo` devuelve `null`. Por eso fallan casi todos los tests. Los que pasan desde el principio están marcados y se anotan en el PR.

### `tests/sesion.test.ts` (`npm test`)

- [x] 2.1 Test (rojo), login válido, con un usuario de prueba creado con `crearUsuarioDePrueba`:
  - En rojo: CA-1 y CA-2. `login` no tiene resolver y responde `INTERNAL_SERVER_ERROR`; CA-2 falla en ese login previo.
  - `CA-1: login válido devuelve el usuario y setea la cookie de sesión`. Comprueba `id`, `usuario`, `nombre` y `rol` en mayúsculas, y que `Set-Cookie` tenga `sid` con `HttpOnly` y `SameSite=Lax`.
  - `CA-2: yo devuelve el usuario después del login`, con la cookie que devolvió `login`.

  Verificar que fallen.
- [x] 2.2 Test (rojo): `CA-7: rechaza usuario o contraseña vacíos con BAD_USER_INPUT`, en dos casos: `usuario` vacío y `contrasena` vacía. Comprueba el código, el mensaje "Los datos enviados no son válidos.", que el cuerpo no repita lo enviado y que no haya `Set-Cookie` con `sid`. Verificar que falle.
  - En rojo: CA-7, en el primer caso (usuario vacío), con `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`.
- [x] 2.3 Test (rojo), logout:
  - En rojo: CA-12, CA-13 y CA-14. CA-12 y CA-13 fallan en el login previo; CA-14, porque `logout` no tiene resolver.
  - `CA-12: logout con sesión la cierra en el servidor`: `logout` devuelve `true`, y después `yo` con la misma cookie es `null`.
  - `CA-13: logout borra la cookie de sesión`: hay un `Set-Cookie` de `sid` vencido (`Expires` en el pasado o `Max-Age=0`).
  - `CA-14: logout sin sesión devuelve true`, sin errores.

  Verificar que fallen.
- [x] 2.4 Test, `yo`:
  - En rojo: CA-21, porque `yo` devuelve `null`. Pasan desde el principio: CA-20, CA-22 y CA-23.
  - `CA-20: yo sin sesión devuelve null`
  - `CA-21: yo con sesión de rol CLIENTE devuelve el usuario`, con `rol` `CLIENTE`. La sesión se inicia con `POST /api/auth/login`, para no depender de `login` de GraphQL.
  - `CA-22: yo con sesión vencida devuelve null`, con `sesiones.set(id, { …, expiraEn: Date.now() - 1000 })`.
  - `CA-23: yo con una cookie que no corresponde a ninguna sesión devuelve null`

  CA-21 tiene que fallar, porque no hay resolver de `yo`. **CA-20, CA-22 y CA-23 pasan desde el principio**: sin resolver, `yo` ya es `null`. Lo que importa es que sigan pasando después de 3.4. Anotarlo en el PR.

### `tests/seguridad-sesion-graphql.test.ts` (`test:seguridad`)

- [x] 2.5 Test (rojo), regeneración de la sesión (dec. 32):
  - En rojo: los dos CA-3. El de GraphQL falla en el primer login; el de REST, porque la cookie anterior sigue dando 200 en lugar de 401.
  - `CA-3: login regenera la sesión e invalida la cookie anterior`, por GraphQL. Se inicia sesión, se hace otro `login` enviando la cookie `sid` y se comprueba que la cookie nueva sea distinta y que `yo` con la anterior sea `null`.
  - `CA-3: login regenera la sesión e invalida la cookie anterior (REST)`: el mismo escenario con `POST /api/auth/login`, y `GET /api/auth/yo` con la cookie anterior responde 401.

  Verificar que fallen. El de REST falla porque hoy `crearSesion` no borra la sesión anterior.
- [x] 2.6 Test (rojo), login inválido:
  - En rojo: CA-4, CA-5 y CA-6, con `INTERNAL_SERVER_ERROR` en lugar de `UNAUTHENTICATED`.
  - `CA-4: rechaza un usuario inexistente con UNAUTHENTICATED`
  - `CA-5: rechaza una contraseña incorrecta igual que un usuario inexistente`. Compara código y mensaje con los de CA-4.
  - `CA-6: rechaza un payload de inyección SQL`, con `' OR 1=1 --`. Comprueba que el tamaño de `sesiones` no cambie.

  Los tres comprueban el mensaje "Necesitás iniciar sesión." y que no haya `Set-Cookie` con `sid`. Son 3 intentos fallidos en este archivo, menos que el límite. Verificar que fallen.
- [x] 2.7 Test: `CA-11: rechaza una operación con más alias que el máximo` (design, sección 5). Importa `MAXIMO_ALIAS` de `src/graphql/maximoAlias.ts`. Empieza y termina con `almacenIntentos.resetAll()`, porque CA-4 a CA-6 ya sumaron intentos en este archivo y los tests que siguen necesitan el contador en cero.
  - En rojo: CA-11, porque el archivo no carga hasta la 3.1 (`MODULE_NOT_FOUND` de `limiteLogin`). Se hizo después de 2.8 y 2.9, para poder verificar antes su resultado.
  - Con `MAXIMO_ALIAS + 1` alias de `login` con credenciales **válidas**: la respuesta tiene `BAD_USER_INPUT` y `data` sin definir, no hay `Set-Cookie` con `sid` y el tamaño de `sesiones` no cambia. Si algún `login` se ejecutara, crearía una sesión.
  - Con `MAXIMO_ALIAS + 1` alias de `login` con credenciales **inválidas**: la respuesta tiene `BAD_USER_INPUT`. Después, 5 `login` inválidos sueltos responden `UNAUTHENTICATED`, y el sexto, con credenciales válidas, responde `TOO_MANY_REQUESTS`. Si la operación rechazada hubiera sumado un intento, el quinto suelto ya respondería `TOO_MANY_REQUESTS`.

  El contador se comprueba por el comportamiento, como en 2.13, sin leer el almacén. **No pasa desde el principio**: el archivo no carga hasta 3.1, porque importa `almacenIntentos`, y el test queda en rojo hasta 3.4, porque sus `login` sueltos necesitan el resolver. La regla de alias de `servidor-graphql` ya rechaza la operación. Anotarlo en el PR.
- [x] 2.8 Test (rojo), CSRF del `logout`, con una sesión iniciada por `POST /api/auth/login`:
  - Pasan desde el principio: CA-15 y CA-16, por `csrfPrevention`. CA-15 no distingue entre `csrfPrevention` y el body parser: los dos responden 400 `BAD_USER_INPUT`.
  - `CA-15: rechaza un logout enviado como petición simple`, por POST `text/plain` con la cookie y sin cabecera de preflight.
  - `CA-16: rechaza un logout enviado por GET`

  Los dos comprueban `BAD_USER_INPUT` y que `GET /api/auth/yo` con la misma cookie siga respondiendo 200. **Pasan desde el principio**: el rechazo lo hace `csrfPrevention`, que ya existe. Lo que importa es que sigan pasando cuando `logout` tenga resolver. Anotarlo en el PR.
- [x] 2.9 Test (rojo), cookie compartida con el REST:
  - En rojo: CA-17, CA-18 y CA-19. CA-17 falla en el login previo; CA-18, porque `yo` devuelve `null`; CA-19, porque `logout` no tiene resolver.
  - `CA-17: el REST reconoce un login hecho por GraphQL`: `GET /api/auth/yo` responde 200 con el mismo `id` y `username`.
  - `CA-18: GraphQL reconoce un login hecho por el REST`: `yo` devuelve el mismo usuario.
  - `CA-19: un logout por GraphQL cierra la sesión para el REST`: después, `GET /api/auth/yo` responde 401.

  Verificar que fallen. CA-18 falla porque `yo` no tiene resolver.

### `tests/seguridad-sesion-limite.test.ts` (`test:seguridad`)

Cada test empieza con `almacenIntentos.resetAll()`. El archivo no compila hasta 3.1, porque importa `almacenIntentos` de `src/middleware/limiteLogin.ts`. Su rojo se verifica después de 3.1 y antes de 3.4.

- [x] 2.10 Test (rojo): `CA-7: la entrada vacía suma un intento fallido al límite compartido (dec. 35)`. Hace 5 `login` con `usuario` vacío, y después un `login` válido responde `TOO_MANY_REQUESTS` sin `Set-Cookie` con `sid`.
  - En rojo: CA-7, porque el archivo no carga hasta la 3.1 (`MODULE_NOT_FOUND` de `limiteLogin`). Su rojo propio se verifica en 3.1.
- [x] 2.11 Test (rojo): `CA-8: el sexto intento fallido responde TOO_MANY_REQUESTS`, en dos casos:
  - En rojo: CA-8, en dos tests (uno por caso), porque el archivo no carga hasta la 3.1 (`MODULE_NOT_FOUND` de `limiteLogin`). Su rojo propio se verifica en 3.1.
  - 5 `login` inválidos por GraphQL, y después un `login` válido por GraphQL responde `TOO_MANY_REQUESTS`.
  - Contador compartido: 3 `POST /api/auth/login` inválidos y 2 `login` inválidos por GraphQL. Después, un `login` válido por GraphQL responde `TOO_MANY_REQUESTS` y un `POST /api/auth/login` válido responde 429.
- [x] 2.12 Test (rojo): `CA-9: los logins exitosos no cuentan para el límite`. Hace 4 inválidos y 3 válidos alternados, y después un `login` válido responde sin errores y con `Set-Cookie`.
  - En rojo: CA-9, porque el archivo no carga hasta la 3.1 (`MODULE_NOT_FOUND` de `limiteLogin`). Su rojo propio se verifica en 3.1.
- [x] 2.13 Test (rojo): `CA-10: una operación con varios login inválidos suma un solo intento` (opción A, dec. 39, design, sección 5).
  - En rojo: CA-10, porque el archivo no carga hasta la 3.1 (`MODULE_NOT_FOUND` de `limiteLogin`). Su rojo propio se verifica en 3.1.
  - Una operación con 3 `login` inválidos con alias responde un solo error, `UNAUTHENTICATED`, y `data` `null`.
  - Después, 4 `login` inválidos sueltos responden `UNAUTHENTICATED`. Si la operación hubiera sumado 3, el tercero ya respondería `TOO_MANY_REQUESTS`.
  - Con eso son 5 intentos fallidos, y el siguiente `login`, con credenciales válidas, responde `TOO_MANY_REQUESTS` sin `Set-Cookie` con `sid`.

  El conteo se comprueba por el comportamiento y no leyendo el almacén, para no depender de la clave exacta (`req.ip`) que arma supertest.

## 3. Implementación (verde)

- [x] 3.1 Crear `src/middleware/limiteLogin.ts` (design, sección 3) y usar `limitadorLogin` en `src/routes/auth.routes.ts`, en lugar de `loginLimiter`. Verificar:
  - Hecho: `limiteLogin.ts` con el almacén compartido, y `limitadorLogin` en `POST /api/auth/login`. Verificado: el REST responde igual que antes (estados, mensajes y cabeceras) y solo cuentan los intentos fallidos. Toca seguridad (límite de intentos): revisar en el PR.
  - `docker compose exec app npm test`: los 54 tests de la base de 1.1 siguen en verde, incluido `tests/auth.test.ts`. El comando termina con error hasta 3.4, por los 7 tests en rojo de `tests/sesion.test.ts` (64 tests: 57 en verde y 7 en rojo).
  - `docker compose exec app node --import tsx --test tests/seguridad-fuerza-bruta.test.ts` en verde: el REST limita igual que antes.
  - `docker compose exec app node --import tsx --test tests/seguridad-sesion-limite.test.ts` compila y sus tests fallan (rojo de 2.10 a 2.13).
- [x] 3.2 Dec. 32: `crearSesion` llama a `destruirSesion(req)` antes de crear la sesión nueva (design, sección 4). Verificar con `docker compose exec app node --import tsx --test tests/seguridad-sesion-graphql.test.ts` que pase `CA-3 (REST)`. El de GraphQL sigue en rojo hasta 3.4.
  - Hecho: `crearSesion` llama a `destruirSesion(req)` dentro de un `try/catch` que ignora solo `URIError` (cookie mal codificada). Verificado: `CA-3 (REST)` pasa a verde en `test:seguridad`. Los dos huecos que deja quedan registrados en la dec. 40. El test de la cookie mal codificada espera su CA en la spec.
- [x] 3.3 Crear `src/graphql/validacion.ts` (`validar`) y `src/services/sesion.service.ts` (`registrarIntento`, `iniciarSesion` y `cerrarSesion`) (design, secciones 2 a 4). Verificar con `docker compose exec app npm run typecheck`: sin errores.
  - Hecho: `validar` en `validacion.ts`, y `registrarIntento`, `iniciarSesion` y `cerrarSesion` en `sesion.service.ts`. `typecheck` sin errores. El comportamiento se verificó con resolvers provisorios, fuera del repo.
- [x] 3.4 Resolvers (design, sección 1): `Usuario` en `usuario.ts`, `yo` en `query.ts`, `login` y `logout` en `mutation.ts`, y `src/graphql/resolvers/index.ts`. En `src/app.ts`, `opciones.resolvers ?? resolvers`. Verificar:
  - `docker compose exec app node --import tsx --test tests/sesion.test.ts`: todo en verde.
  - `docker compose exec app node --import tsx --test tests/seguridad-sesion-graphql.test.ts`: todo en verde.
  - `docker compose exec app node --import tsx --test tests/seguridad-sesion-limite.test.ts`: CA-7, CA-8, CA-9 y CA-10 en verde.
  - `docker compose exec app npm run typecheck`: sin errores.
  - Hecho: resolvers `Usuario`, `yo`, `login` y `logout`, `index.ts`, y `opciones.resolvers ?? resolvers` en `src/app.ts`. Pasan `tests/sesion.test.ts` (10/10) y `tests/seguridad-sesion-graphql.test.ts` (11/11). `npm test` queda en 64/64, `test:seguridad` en 59/59 (incluye los 5 de `tests/seguridad-sesion-limite.test.ts`) y `check:security` sigue en 37/37 críticos.
- [x] 3.5 Correr `docker compose exec app node --import tsx --test tests/servidor-graphql.test.ts tests/seguridad-graphql.test.ts` y verificar que sigan en verde: la app real ahora tiene resolvers, y CA-1, CA-2 y CA-9 de `servidor-graphql` usan la app real.
  - Hecho: con los resolvers reales siguen en verde `tests/servidor-graphql.test.ts` (6/6) y `tests/seguridad-graphql.test.ts` (14/14), incluidos CA-1, CA-2 y CA-9 de `servidor-graphql`.

## 4. Verificación final

- [x] 4.1 Correr `docker compose exec app npm run typecheck` y verificar que termine sin errores. Verificar con `grep -nw "any" src/middleware/limiteLogin.ts src/services/sesion.service.ts src/graphql/validacion.ts src/graphql/resolvers/*.ts tests/sesion.test.ts tests/seguridad-sesion-graphql.test.ts tests/seguridad-sesion-limite.test.ts` que no haya `any` como tipo.
  - Hecho: `typecheck` sin errores y `grep` sin coincidencias.
- [x] 4.2 Correr `docker compose exec app npm test` y verificar que todo quede en verde, incluido `tests/sesion.test.ts`. Esperado: los 54 de 1.1 más los de este change.
  - Hecho: 64/64 en verde: los 54 de 1.1 más los 10 de `tests/sesion.test.ts`.
- [x] 4.3 Correr `docker compose exec app npm run test:seguridad` y verificar que todo quede en verde, incluidos los dos archivos nuevos. Comparar por nombre con la línea de base de 1.1: no se pierde ni cambia de estado ninguno.
  - Hecho: 59/59 en verde: los 43 de 1.1 más 16 de este change (11 de `tests/seguridad-sesion-graphql.test.ts` y 5 de `tests/seguridad-sesion-limite.test.ts`). Comparado por nombre con 1.1: no falta ni cambió de estado ninguno.
- [x] 4.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔ con 37/37 críticos, igual que en 1.1.
  - Hecho: ✔ con 37/37 críticos y los mismos 3 recomendados pendientes que en 1.1 (AUTH-13, AUTH-15 y CFG-05).
- [x] 4.5 Correr `docker compose up -d --build --wait && bash scripts/verificar-csrf.sh` y verificar que termine con "✔ dec. 34 verificada en el contenedor". El script usa `mutation { logout }`, que ahora tiene resolver: los seis casos tienen que seguir rechazándose.
  - Hecho: la primera corrida, con el comando original (sin `--wait`), falló porque la app todavía no escuchaba. La verificación final se hizo con `--wait` y `--force-recreate app`, para probar con el contenedor recién creado: los seis casos en ✔ y el mensaje "✔ dec. 34 verificada en el contenedor".
- [x] 4.6 Correr `docker compose exec app npm audit` y verificar que solo aparezcan los tres avisos aceptados en la dec. 37, con sus severidades propias. Si Zod (1.3) trae un aviso nuevo, no se cierra el change: se revisa con el grupo.
  - Hecho: `npm audit` muestra solo los tres avisos aceptados en la dec. 37: GHSA-9q82-xgwf-vj6h (moderate), GHSA-7mx3-vvmw-hjmv (high) y GHSA-w5hq-g745-h8pq (moderate). No hay avisos de Zod. Total: 5 (1 moderate, 4 high), igual que en el `design.md` de `servidor-graphql`.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: sesion`: la corrección de CA-10 en `specs/sesion/spec.md` y la dec. 39 en `decisiones.md`, en un commit propio, antes de cualquier test. Después, este `design.md` y `tasks.md`.
  2. `chore: agrega zod`: `package.json` y `package-lock.json` de 1.3.
  3. `test: sesion (rojo)`: los tres archivos de tests y los scripts de `package.json` de 1.4.
  4. `feat: sesion (verde)`: grupo 3.
  5. `refactor:` si hace falta.
- En el resumen del PR, indicar que el change toca autenticación, validación, errores y el login del REST (dec. 32), para revisión.
- Anotar en el PR los tests que pasan desde el principio: CA-15, CA-16, CA-20, CA-22 y CA-23. CA-11 no es uno de ellos: su archivo no carga hasta 3.1 y el test queda en rojo hasta 3.4, porque sus `login` sueltos necesitan el resolver.

## Criterios → tareas

| CA | Archivo | Test (rojo) | Verde |
|---|---|---|---|
| CA-1 | `sesion.test.ts` | 2.1 | 3.4 |
| CA-2 | `sesion.test.ts` | 2.1 | 3.4 |
| CA-3 (GraphQL) | `seguridad-sesion-graphql.test.ts` | 2.5 | 3.2 y 3.4 |
| CA-3 (REST) | `seguridad-sesion-graphql.test.ts` | 2.5 | 3.2 |
| CA-4 | `seguridad-sesion-graphql.test.ts` | 2.6 | 3.4 |
| CA-5 | `seguridad-sesion-graphql.test.ts` | 2.6 | 3.4 |
| CA-6 | `seguridad-sesion-graphql.test.ts` | 2.6 | 3.4 |
| CA-7 (código y mensaje) | `sesion.test.ts` | 2.2 | 3.4 |
| CA-7 (suma al contador) | `seguridad-sesion-limite.test.ts` | 2.10 | 3.1 y 3.4 |
| CA-8 | `seguridad-sesion-limite.test.ts` | 2.11 | 3.1 y 3.4 |
| CA-9 | `seguridad-sesion-limite.test.ts` | 2.12 | 3.4 |
| CA-10 | `seguridad-sesion-limite.test.ts` | 2.13 | 3.1 y 3.4 |
| CA-11 | `seguridad-sesion-graphql.test.ts` | 2.7 (no carga hasta 3.1) | 3.1 y 3.4 |
| CA-12 | `sesion.test.ts` | 2.3 | 3.4 |
| CA-13 | `sesion.test.ts` | 2.3 | 3.4 |
| CA-14 | `sesion.test.ts` | 2.3 | 3.4 |
| CA-15 | `seguridad-sesion-graphql.test.ts` | 2.8 (pasa desde el principio) | `servidor-graphql` |
| CA-16 | `seguridad-sesion-graphql.test.ts` | 2.8 (pasa desde el principio) | `servidor-graphql` |
| CA-17 | `seguridad-sesion-graphql.test.ts` | 2.9 | 3.4 |
| CA-18 | `seguridad-sesion-graphql.test.ts` | 2.9 | 3.4 |
| CA-19 | `seguridad-sesion-graphql.test.ts` | 2.9 | 3.4 |
| CA-20 | `sesion.test.ts` | 2.4 (pasa desde el principio) | 3.4 |
| CA-21 | `sesion.test.ts` | 2.4 | 3.4 |
| CA-22 | `sesion.test.ts` | 2.4 (pasa desde el principio) | 3.4 |
| CA-23 | `sesion.test.ts` | 2.4 (pasa desde el principio) | 3.4 |
