# Tasks

No empezar el grupo 1 hasta que el PR con `proposal.md`, la spec, `design.md` y este archivo esté aprobado e integrado.

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite en el scratchpad. Esperado: todo en verde. Si algo falla, informarlo y no seguir.
- [x] 1.2 Crear `tests/seguridad-login-tiempo.test.ts`. Agregarlo a `test:seguridad` en `package.json`, y a `security` y `root` en `tests/vitest/fixtures/approved-node-selections.json`, en orden alfabético (`design.md`, punto 4). Antes, verificar que el fixture siga con 24, 15 y 41 (`functional`, `security` y `root`). Reconstruir con `docker compose up -d --build --wait`, verificar que el sha256 de `package.json` sea igual en el repo y en el contenedor, y que CA-2 de `infra-testing` siga en verde.
- [x] 1.3 Preparar el archivo (`design.md`, puntos 3 y 4):
  - `before`: `prepararBase()`, borrar `sec_tiempo_inexistente` y `sec_tiempo_inexistente_2`, crear `sec_tiempo_existente` con `crearUsuarioDePrueba` e insertar `sec_tiempo_sin_clave` con `password = ''` por una consulta parametrizada.
  - `beforeEach`: `almacenIntentos.resetAll()`.
  - `after`: `almacenIntentos.resetAll()` y `limpiarDatosDePrueba()`.
  - En cada test, instalar el espía con `t.mock.method(bcrypt, "compare")` justo antes del login que se prueba, nunca en el `before`. `crearUsuarioDePrueba` hace un login exitoso, que también llama a `compare`.

Se verifica corriendo el archivo directamente:
- `docker compose exec app node --import tsx --test tests/seguridad-login-tiempo.test.ts`

No vale un rojo por un error de carga, de tipos o de conexión a la base.

- [x] 1.4 Test (rojo): `CA-1: login de GraphQL con usuario inexistente compara contra el hash ficticio`. Verificar que falle porque `compare` se llamó 0 veces.
- [x] 1.5 Test: `CA-2: login de GraphQL con contraseña incorrecta compara contra el hash guardado`. Esperado: en verde desde el commit de tests, porque hoy ese camino ya compara contra el hash guardado. Es una guarda contra una implementación que use siempre el hash ficticio. Se explica en el PR.
- [x] 1.6 Test (rojo): `CA-3: login del REST con usuario inexistente compara contra el hash ficticio`. Verificar que falle porque `compare` se llamó 0 veces, con la respuesta 401 sin cambios.
- [x] 1.7 Test (rojo): `CA-4: login de un usuario con contraseña guardada vacía compara contra el hash ficticio`. Verificar que falle porque `compare` se llamó 0 veces.
- [x] 1.8 Test (rojo): `CA-5: dos logins con usuarios inexistentes usan el mismo hash ficticio`. Verificar que falle porque `compare` se llamó 0 veces en cada login.
- [x] 1.9 Test (rojo): `CA-6: un login con usuario inexistente se rechaza aunque compare diera true`. Con `t.mock.method(bcrypt, "compare", async () => true)`. Verificar que falle porque `compare` se llamó 0 veces, no porque el login haya sido aceptado.
- [x] 1.10 Correr `docker compose exec app npm run test:seguridad` y verificar que los tests de 1.1 sigan en verde: el archivo nuevo no tiene que afectar a los demás.

## 2. Implementación

- [x] 2.1 En `src/services/usuarios.service.ts`, importar `randomBytes` de `node:crypto` y agregar, después de `SALT_ROUNDS`, la constante del hash ficticio con `bcrypt.hashSync(randomBytes(32).toString("hex"), SALT_ROUNDS)` (`design.md`, punto 2).
- [x] 2.2 Reescribir `autenticar` con un único `bcrypt.compare` y la condición final de `design.md`, punto 1. Actualizar su comentario. Verificar que CA-1, CA-3, CA-4, CA-5 y CA-6 pasen y que CA-2 siga en verde.
- [x] 2.3 Revisión manual del diff de `usuarios.service.ts`:
  - `autenticar` tiene una sola llamada a `bcrypt.compare` y ningún `return` antes de ella;
  - no hay literales con forma de hash (`$2a$`, `$2b$`) ni contraseñas;
  - no cambian la consulta de `buscarPorUsername`, la firma de `autenticar` ni el resto del archivo.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores ni `any` en los archivos nuevos o modificados.
- [x] 3.2 Correr `docker compose exec app npm test`. Esperado: igual que en 1.1, comparando por nombre, incluidos CA-1 a CA-3 de `sesion` y CA-2 de `infra-testing`.
  - Resultado: Node 250/250, comparado por nombre contra la línea de base (sin diferencias). Vitest 27 archivos y 357 tests, igual que la línea de base por conteo, y el CA-2 de infra-testing pasa. No se compararon los nombres de Vitest: el reporter por defecto omite los tests rápidos, y las 3 diferencias de nombre son tests de front. No hay cambios en tests de seguridad.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: los tests de 1.1 más los 6 de este change, en verde.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔.
- [x] 3.5 Correr `openspec validate login-tiempo-uniforme --strict` y verificar que sea válido.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: login-tiempo-uniforme`: proposal, spec, design y tareas.
  2. `test: login-tiempo-uniforme (rojo)`: el test nuevo, `package.json` y `approved-node-selections.json`.
  3. `feat: login-tiempo-uniforme (verde)`: grupo 2.
- En el PR, indicar:
  - que toca la autenticación y los errores del login, para revisión;
  - que CA-2 está en verde desde el commit de tests, y por qué;
  - que los criterios prueban que se ejecuta el mismo trabajo, no que tarde lo mismo (`design.md`, punto 3);
  - que se actualizó la referencia de suites de `infra-testing`.

## Criterios → tareas

- CA-1: test en 1.4, verde con 2.2.
- CA-2: test en 1.5, verde desde 1.5; se mantiene con 2.2.
- CA-3: test en 1.6, verde con 2.2.
- CA-4: test en 1.7, verde con 2.2.
- CA-5: test en 1.8, verde con 2.1 y 2.2.
- CA-6: test en 1.9, verde con 2.2.
