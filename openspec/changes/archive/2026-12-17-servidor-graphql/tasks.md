# Tasks

## 1. Preparación

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y anotar en el PR qué pasa y qué falla antes de este change.
- [x] 1.2 Chore: copiar `package-lock.json` en la imagen.
  - Primero, confirmar que el lock está versionado: `git ls-files package-lock.json` tiene que devolver `package-lock.json`. Si no devuelve nada, no se sigue: se avisa al grupo.
  - En el `Dockerfile`, cambiar `COPY package.json tsconfig.json ./` por `COPY package.json package-lock.json tsconfig.json ./`, para que la imagen instale las versiones exactas del lock, también las de las dependencias transitivas de `@apollo/server`. Va antes de reconstruir la imagen en 1.3.
  - En el `Dockerfile`, cambiar también `RUN npm install --no-audit --no-fund` por `RUN npm ci --no-audit --no-fund`. `npm ci` exige que `package-lock.json` coincida con `package.json`, y si no coinciden la construcción falla. Por eso el `npm install --save-exact` de 1.3, que actualiza los dos archivos, va antes de reconstruir la imagen.
  - Verificar, después de la reconstrucción de 1.3:
    - `docker compose exec app ls package-lock.json` muestra el archivo.
    - `docker compose exec app npm run check:security` no empeora respecto de 1.1, porque el checklist revisa el `Dockerfile`.
- [x] 1.3 Agregar la dependencia fijada exacta (design, sección 1): `npm install --save-exact @apollo/server@4.13.0` en el host, que actualiza `package.json` y `package-lock.json`. Reconstruir la imagen con `docker compose up -d --build`, porque `package.json` no está montado en el contenedor. Verificar:
  - `docker compose exec app npm ls @apollo/server --depth=0` muestra `@apollo/server@4.13.0`.
  - En `package.json` la versión figura como `"4.13.0"`, sin `^`.
  - `docker compose exec app node -v` muestra `v22.x`.
- [x] 1.4 Verificar la resolución de tipos de los subpaths (design, Risks: `moduleResolution`), sin crear archivos:
  - Correr `docker compose exec app npm run typecheck`. Tiene que terminar sin errores. Todavía ningún archivo importa `@apollo/server`, así que este paso no cubre los subpaths.
  - Con el compilador de TypeScript del contenedor (`ts.resolveModuleName`) y las opciones que lee de `tsconfig.json` (`moduleResolution` `Node10`, `module` `CommonJS`), resolver `@apollo/server/express4` y `@apollo/server/plugin/disabled` como imports de `src/app.ts`. Los dos tienen que resolver a un `.d.ts` que exporte `expressMiddleware` y `ApolloServerPluginLandingPageDisabled`, respectivamente, sin diagnósticos en esos `.d.ts`.
  - El typecheck completo se vuelve a correr en la tarea 3.2, cuando `src/app.ts` importe Apollo.
  - Si falla, no se sigue: se discute el cambio de `moduleResolution` con el grupo.
- [x] 1.5 Crear `tests/servidor-graphql.test.ts` y `tests/seguridad-graphql.test.ts` vacíos. Agregar el primero al script `test` y el segundo a `test:seguridad` en `package.json`, y reconstruir la imagen con `docker compose up -d --build`.
  - Los tests se nombran `CA-N: <comportamiento>`, o `Decisión N: <comportamiento>` si no hay CA.
  - Verificar que `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad` ejecuten los archivos nuevos.

## 2. Tests en rojo

Los tests que usan "la app de prueba" llaman a `crearApp({ typeDefs, resolvers })` con el esquema de prueba de la sección 2 del design (`usuarioDelContexto`, `falla`, `prohibido` y la mutación `marcar` con contador). Mientras no exista `crearApp`, ni `/graphql`, fallan todos los tests menos CA-2.

Los tests en rojo se verifican corriendo cada archivo directamente, sin reconstruir la imagen:
- `docker compose exec app node --import tsx --test tests/servidor-graphql.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts`

### `tests/servidor-graphql.test.ts` (`npm test`)

- [x] 2.1 Test (rojo): `CA-1: responde la primera petición hecha justo después de crearApp` (design, sección 1: arranque en segundo plano). Llama a `crearApp` dentro del test y, sin esperar, envía `{ __typename }` por POST. Espera 200 y `data.__typename` `"Query"`. Va antes que cualquier test del montaje. Verificar que falle.
- [x] 2.2 Test (rojo): `CA-1: responde { __typename } por POST application/json`, con la app real (`export default`). Verificar que falle.
- [x] 2.3 Test: `CA-2: /api/salud responde 200 y una ruta inexistente bajo /api responde 404`, con la app real. Es un test de no regresión: **pasa desde el principio**, y lo que importa es que siga pasando después del montaje (3.3). Anotarlo así en el PR.
- [x] 2.4 Test (rojo), con la app de prueba (design, sección 2):
  - `CA-3: con cookie sid válida el resolver recibe el usuario de la sesión`. Se inicia sesión con `POST /api/auth/login` usando los helpers de `tests/helpers.ts`, y `usuarioDelContexto` devuelve `ctx.usuario?.username`.
  - `CA-4: sin cookie, con cookie vencida o desconocida el contexto tiene usuario null`, en tres casos. La sesión vencida se arma con `sesiones.set(..., { expiraEn: Date.now() - 1000 })`, como en `tests/sesion-expiracion.test.ts`.

  Verificar que fallen.
- [x] 2.5 Test (rojo): `CA-8: ejecuta una mutación por POST application/json`, con la app de prueba. El contador de `marcar` sube en 1. Verificar que falle.

### `tests/seguridad-graphql.test.ts` (`test:seguridad`)

- [x] 2.6 Test (rojo), unitario: `Decisión 34: formatError convierte BAD_REQUEST en BAD_USER_INPUT`, con el mensaje "Los datos enviados no son válidos.". Llama a `formatError` directamente, sin app. Verificar que falle con el `formatError` actual, que hoy lo convierte en `INTERNAL_SERVER_ERROR`.
- [x] 2.7 Test (rojo), CSRF con la app de prueba y `marcar` (el contador no cambia):
  - `CA-5: rechaza una mutación por POST text/plain con BAD_USER_INPUT y HTTP 400`
  - `CA-6: rechaza una mutación por POST form-urlencoded o multipart con BAD_USER_INPUT y HTTP 400`
  - `CA-7: rechaza una mutación por GET con BAD_USER_INPUT`

  Verificar que fallen.
- [x] 2.8 Test (rojo), errores:
  - `CA-9: una consulta a un campo inexistente responde BAD_USER_INPUT sin nombrar el campo`, con la app real.
  - `CA-10: un error sin código responde INTERNAL_SERVER_ERROR sin el mensaje original`, con la app de prueba y `falla`.
  - `CA-11: un error FORBIDDEN mantiene el código con el mensaje fijo`, con la app de prueba y `prohibido`.
  - `CA-12: ninguna respuesta de error incluye stacktrace y todas usan los mensajes fijos`, con un rechazo por CSRF, un error de validación y uno interno. El contenedor ya corre con `NODE_ENV: development`, y el test lo comprueba antes de ejecutarse.

  Verificar que fallen.
- [x] 2.9 Test (rojo), máximo de alias (dec. 36), con `__typename` y alias en la app de prueba:
  - `CA-13: una operación con 5 alias se ejecuta`
  - `CA-14: rechaza una operación con 6 alias con BAD_USER_INPUT`. El contador de `marcar` no cambia si la operación es una mutación con 6 alias.
  - `CA-15: los alias dentro de fragmentos cuentan`, con 3 alias en la operación y 3 en un fragmento.

  Verificar que fallen.
- [x] 2.10 Test (rojo), unitario: `Decisión 36: la regla de alias corta el recorrido al superar el máximo` (design, sección 5).
  - Documento de 25 niveles de fragmentos, con dos spreads del nivel siguiente en cada uno y un alias en el último. Sin el corte, la regla recorrería unos 33 millones de alias.
  - `validate(esquema, parse(documento), [maximoAlias(5)])` termina en menos de 1 segundo y devuelve **un único** error.

  Verificar que falle, porque `maximoAlias` todavía no existe.
- [x] 2.11 Test (rojo): `CA-16: rechaza un POST con un array de operaciones con BAD_USER_INPUT`, con la app de prueba. El contador de `marcar` no cambia. Verificar que falle.

## 3. Implementación (verde)

- [x] 3.1 Crear `src/graphql/servidor.ts` (design, sección 1):
  - `ApolloServer<Contexto>` con `typeDefs` y `resolvers` recibidos.
  - Opciones: `formatError` de `seguridad.ts`, `csrfPrevention: true`, `allowBatchedHttpRequests: false`, `includeStacktraceInErrorResponses: false` y el plugin `ApolloServerPluginLandingPageDisabled()`.
  - Arranque con `startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests()`.
  - `ResolversGraphQL` derivado de las opciones de `ApolloServer<Contexto>`, sin `any`.
  - `introspection` y `validationRules` todavía no: se agregan en el grupo 4. `hideSchemaDetailsFromClientErrors` no se agrega (design, sección 4).

  Verificar con `docker compose exec app npm run typecheck`: sin errores fuera de los esperados. Hasta la 3.2 se esperan TS2614 (`crearApp`) en `tests/servidor-graphql.test.ts` y `tests/seguridad-graphql.test.ts`; el TS2307 de `maximoAlias` se espera hasta el grupo 4.
- [x] 3.2 Cambiar `src/app.ts` (design, secciones 1 y 2):
  - `crearApp(opciones?: OpcionesGraphQL)` con `export default crearApp()`.
  - `/graphql` con `express.json({ limit: '100kb' })` y `expressMiddleware(servidor, { context: crearContexto })`, montado después de `helmet` y **antes** del `express.json({ limit: '1mb' })` global.
  - Por defecto, el esquema se lee de `src/graphql/schema.graphql`.
  - `src/server.ts`, `tests/helpers.ts` y `tests/sesion-expiracion.test.ts` no cambian.
  - Verificar con `docker compose exec app npm run typecheck`, con `src/app.ts` importando `@apollo/server`: sin errores fuera de los esperados. Con esta tarea desaparecen los TS2614 (`crearApp`) de `tests/servidor-graphql.test.ts` y `tests/seguridad-graphql.test.ts`; el TS2307 de `maximoAlias` se espera hasta el grupo 4.
- [x] 3.3 Verificar en verde con `docker compose exec app npm test`: 2.1 a 2.5 pasan, CA-2 sigue pasando y los tests existentes (incluido `tests/autorizacion.test.ts`) siguen en verde.
  - Si 2.1 (primera petición) falla, se para y se revisa el design (sección 1) antes de seguir.

## 4. Seguridad (`test:seguridad`)

- [x] 4.1 Registrar el estado antes de este grupo con `docker compose exec app npm run test:seguridad`.
  - Tienen que seguir en rojo: 2.6 (dec. 34), CA-5, CA-6, CA-7, CA-16, CA-14, CA-15 y 2.10 (corte).
  - Con el montaje del grupo 3 ya pueden pasar CA-9, CA-10, CA-11, CA-12 y CA-13.
  - Anotar el resultado en el PR.
- [x] 4.2 Confirmar en rojo 2.6 y luego cambiar `formatError` en `src/graphql/seguridad.ts`: `BAD_REQUEST` → `BAD_USER_INPUT` con el mensaje fijo (dec. 34, design, sección 1). Verificar:
  - `docker compose exec app npm run test:seguridad`: pasan 2.6, CA-5, CA-6, CA-7 y CA-16.
  - `docker compose exec app npm test`: los tests de `formatError` de `tests/autorizacion.test.ts` siguen en verde.
  - Justo después, `docker compose up -d --build && bash scripts/verificar-csrf.sh` (design, sección 7). Tiene que terminar con "✔ dec. 34 verificada en el contenedor", con Node `v22.x` y `@apollo/server@4.13.0`. Anotar la salida en el PR. Si algún caso da `✘`, no se sigue con 4.3: se revisa la dec. 34 con el grupo.
- [x] 4.3 Confirmar en rojo CA-14, CA-15 y 2.10 y luego crear `src/graphql/maximoAlias.ts` (dec. 36, design, sección 5):
  - Exporta `MAXIMO_ALIAS = 5` y `maximoAlias(maximo): ValidationRule`.
  - Cuenta los alias por spread, con el conjunto de fragmentos en recorrido para evitar ciclos.
  - Corta el recorrido y reporta un solo error al superar el máximo.

  Registrarla en `validationRules` en `src/graphql/servidor.ts`. Verificar con `docker compose exec app npm run test:seguridad` que pasen CA-13, CA-14, CA-15 y 2.10.
- [x] 4.4 Falla 31 (design, sección 4): verificar con `docker compose exec app npm run test:seguridad` que CA-17 y CA-9 estén en verde, y con `docker compose exec app npm run typecheck`. CA-17 pasa en verde desde el principio porque `formatError` ya reemplaza el mensaje de los errores de validación: anotarlo en el PR. La opción `hideSchemaDetailsFromClientErrors` de Apollo no se implementa.
- [x] 4.5 Agregar `introspection: config.nodeEnv !== 'production'` en `src/graphql/servidor.ts` (falla 25, dec. 38, design, sección 3). Verificar con `bash scripts/verificar-introspeccion.sh`, con `docker compose up -d`. El script arranca dentro del contenedor un proceso nuevo del servidor por cada entorno, en otro puerto, y le consulta `__schema`. Tiene que terminar con "✔ dec. 38 verificada en el contenedor":
  - Con `NODE_ENV=production`: estado 400, un error con `extensions.code` `BAD_USER_INPUT` y el mensaje "Los datos enviados no son válidos.", sin `data.__schema`.
  - Con `NODE_ENV=development`: estado 200 y devuelve `queryType`.
  - Anotar la salida en el PR.

## 5. Verificación final

- [x] 5.1 Correr `docker compose exec app npm run typecheck` y verificar que termine sin errores. Verificar con `grep -nw "any" src/graphql/servidor.ts src/graphql/maximoAlias.ts src/app.ts tests/servidor-graphql.test.ts tests/seguridad-graphql.test.ts` que no haya `any` como tipo.
- [x] 5.2 Correr `docker compose exec app npm test` y verificar que todo quede en verde, incluido `tests/servidor-graphql.test.ts`.
- [x] 5.3 Correr `docker compose exec app npm run test:seguridad` y verificar que todo quede en verde, incluido `tests/seguridad-graphql.test.ts`. Comparar con la línea de base de 1.1. Línea de base de la 1.1 (29 tests de `test:seguridad`): coinciden por nombre, sin faltantes ni cambios de estado.
- [x] 5.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔.
- [x] 5.5 Correr `docker compose up -d --build && bash scripts/verificar-csrf.sh` (dec. 34, design, sección 7) y verificar que termine con "✔ dec. 34 verificada en el contenedor", con Node `v22.x` y `@apollo/server@4.13.0`. Si algún caso da `✘`, no se cierra el change: se revisa la dec. 34 con el grupo.
- [x] 5.6 Correr `docker compose exec app npm audit` (dec. 37, design, Risks) y verificar que los avisos sean solo los tres aceptados: GHSA-9q82-xgwf-vj6h, GHSA-7mx3-vvmw-hjmv y GHSA-w5hq-g745-h8pq, con las mismas severidades. `npm audit` termina con código distinto de 0 mientras haya avisos, y eso es lo esperado. Pegar la salida en el PR. Si aparece un aviso nuevo o cambia la severidad de alguno, no se cierra el change: se revisa con el grupo. Los tres avisos aceptados, con sus severidades propias. El high que muestra la salida de texto en `@apollo/server` viene de la dependencia `@graphql-tools/schema` (GHSA-7mx3).

## Workflow follow-up

- Commits en este orden:
  1. `chore: copia package-lock.json en la imagen`: `Dockerfile` de 1.2.
  2. `chore: agrega @apollo/server 4.13.0`: `package.json` y `package-lock.json` de 1.3.
  3. `test: servidor-graphql (rojo)`: archivos de tests y scripts de `package.json` del grupo 2.
  4. `feat: servidor-graphql (verde)`: implementación de los grupos 3 y 4.
  5. `refactor:` si hace falta.
- En el resumen del PR, indicar que el change toca validación, errores y el manejo de CSRF, para revisión.
- No entran en estas tareas hasta que el grupo decida (design, Open Questions):
  - El CA del 413 de `/graphql`.
  - La confirmación de la falla 32.
  - El conteo de alias por spread.
- El change `sesion` depende de este: su CA-11 usa `MAXIMO_ALIAS`.
- Archivar el change cuando la revisión esté completa.
