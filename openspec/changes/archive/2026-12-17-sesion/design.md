# Design

## Context

Ver `proposal.md` (Why) y `specs/sesion/spec.md` (requisitos CA-1 a CA-23).

Estado actual (rama `feat/sesion-graphql-impl`, desde `dev`, con `servidor-graphql` ya mergeado):
- `/graphql` está montado con `crearContexto`, `csrfPrevention`, `formatError` (dec. 30, 31 y 34) y la regla `maximoAlias(MAXIMO_ALIAS)` con `MAXIMO_ALIAS = 5` (dec. 36). Todo eso viene de `servidor-graphql`.
- `crearContexto` (`src/graphql/contexto.ts`) arma `{ usuario, req, res }` con `obtenerSesion(req)`. Sin sesión, con sesión vencida o con una cookie desconocida, `usuario` es `null`.
- `src/app.ts` usa `opciones.resolvers ?? {}`: la app real todavía no tiene resolvers. Los archivos de `src/graphql/resolvers/` están vacíos.
- `src/middleware/sesion.ts`: `crearSesion` genera un id aleatorio y setea `sid` con `HttpOnly`, `SameSite=Lax` y `Secure` solo en producción, pero **no borra la sesión anterior** (dec. 32). `destruirSesion` borra la sesión de la cookie, y `obtenerSesion` descarta las vencidas.
- `src/routes/auth.routes.ts`: `loginLimiter` es un `rateLimit` de `express-rate-limit` 7.5.1 con `windowMs` de 15 minutos, `limit` 5 y `skipSuccessfulRequests: true`, y usa el `MemoryStore` interno por defecto. La entrada vacía responde 400 y cuenta como intento fallido.
- `usuarios.autenticar(username, password)` (`src/services/usuarios.service.ts`) usa una consulta parametrizada y bcrypt, y devuelve el `Usuario` o `null`.
- `UsuarioSesion` es `{ id, username, rol, nombre }`, con `rol` en minúsculas. El tipo `Usuario` del esquema tiene `usuario` (no `username`) y `rol: Rol!` en mayúsculas.
- Dependencias: Zod no está instalado todavía; se agrega en la tarea 1.3. GraphQL Code Generator tampoco, y queda fuera de este change.

## Goals / Non-Goals

**Goals:**
- `login`, `logout` y `yo` por GraphQL, con la misma cookie `sid` y el mismo almacén de sesiones que el REST.
- Un solo contador de intentos de login por IP para el REST y GraphQL (dec. 35).
- Regenerar la sesión en el login y dejar inservible la cookie anterior, en los dos logins (dec. 32).
- Resolvers delgados: validan con Zod, llaman a `services/` y convierten el resultado en el error con su código.

**Non-Goals:**
- Migrar el panel (`public/`) al `login` de GraphQL.
- `cambiarMiContrasena`, `csrf-token` (dec. 17) y los resolvers de otras funcionalidades.
- GraphQL Code Generator (decisión del grupo): los argumentos de `login` salen del esquema de Zod, y los resolvers de este change no necesitan otros tipos generados.
- Cambiar el comportamiento del `logout` del REST.

## Decisions

### 1. Resolvers y su registro en la app

Archivos (hoy vacíos):
- `src/graphql/resolvers/usuario.ts`: resolver del tipo `Usuario`. El padre es un `UsuarioSesion`.
  - `usuario: (u) => u.username`
  - `rol: (u) => u.rol.toUpperCase()`. El enum `Rol` del esquema es `ADMIN`, `BARISTA`, `MOZO`, `CLIENTE`.
  - `id` y `nombre` se resuelven solos.
- `src/graphql/resolvers/query.ts`: `yo: (_padre, _args, ctx) => ctx.usuario`. No lanza errores. El `null` de CA-20, CA-22 y CA-23 sale de `crearContexto` (dec. 6).
- `src/graphql/resolvers/mutation.ts`: `login` y `logout` (secciones 2 a 4).
- `src/graphql/resolvers/index.ts` (nuevo): junta `Query`, `Mutation` y `Usuario` en un objeto `ResolversGraphQL`.

En `src/app.ts`, `opciones.resolvers ?? {}` pasa a ser `opciones.resolvers ?? resolvers`, con el `index.ts` nuevo. Los tests de `servidor-graphql` que usan la app de prueba no cambian, porque pasan sus propios resolvers.

`login` y `logout` usan `ctx.req` y `ctx.res`, que ya están en el contexto. Los resolvers no leen cookies: eso lo hacen las funciones de `src/middleware/sesion.ts`.

### 2. `login`: orden de las comprobaciones

El resolver hace, en este orden:

1. **Contar el intento:** `const bloqueado = await sesion.registrarIntento(clave(ctx.req))`. Si `bloqueado`, lanza `GraphQLError` con `TOO_MANY_REQUESTS`. El intento queda contado, igual que en el REST, donde un 429 tampoco se descuenta.
2. **Validar con Zod:** `esquemaLogin = z.object({ usuario: z.string().min(1), contrasena: z.string().min(1) })`. Si falla, lanza `BAD_USER_INPUT`. El intento ya se contó en el paso 1, así que la entrada vacía suma un intento fallido (dec. 35, CA-7).
3. **Autenticar:** `const usuario = await sesion.iniciarSesion(ctx.req, ctx.res, datos)`. Si devuelve `null`, lanza `UNAUTHENTICATED` (CA-4 a CA-6). El intento queda contado.
4. **Éxito:** `iniciarSesion` crea la sesión y descuenta el intento, así que los logins exitosos no cuentan (CA-9). El resolver devuelve el `UsuarioSesion`.

Contar antes de validar es lo que hace que un login válido responda `TOO_MANY_REQUESTS` cuando el límite ya se superó (CA-8).

Los mensajes los fija `formatError` según el código (dec. 30 y 33). El resolver lanza `GraphQLError` con el código y no escribe el texto. Para la validación se agrega `validar(esquema, datos)` en `src/graphql/validacion.ts`, que usa `safeParse` y, si falla, lanza `GraphQLError` con `BAD_USER_INPUT`. Si un `ZodError` llegara a `formatError` sin código, saldría como `INTERNAL_SERVER_ERROR`, y eso un error esperado no puede ser (AGENTS.md).

`src/services/sesion.service.ts` (nuevo) no conoce GraphQL:
- `registrarIntento(clave): Promise<boolean>`: suma un intento y devuelve si se superó el límite.
- `iniciarSesion(req, res, { usuario, contrasena }): Promise<UsuarioSesion | null>`: autentica con `usuarios.autenticar`. Si las credenciales son válidas, llama a `crearSesion` y descuenta el intento.
- `cerrarSesion(req, res): void`: sección 4.

### 3. Contador de intentos compartido con el REST (dec. 35)

Archivo nuevo: `src/middleware/limiteLogin.ts`.
- `LIMITE_INTENTOS = 5` y `VENTANA_MS = 15 * 60 * 1000`.
- `almacenIntentos = new MemoryStore()`, de `express-rate-limit`.
- `claveIntentos(req) = req.ip ?? ''`. Es el mismo valor que usa el `keyGenerator` por defecto de la versión 7.5.1, que devuelve `request.ip`.
- `limitadorLogin = rateLimit({ windowMs: VENTANA_MS, limit: LIMITE_INTENTOS, store: almacenIntentos, keyGenerator: claveIntentos, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false, message: … })`. Tiene las mismas opciones y el mismo mensaje que el `loginLimiter` actual.

`src/routes/auth.routes.ts` reemplaza su `loginLimiter` por `limitadorLogin`. El REST sigue igual: suma un intento al entrar, bloquea cuando el conteo supera 5 y descuenta solo las respuestas con estado menor a 400.

GraphQL no pasa por el middleware. `sesion.service.ts` usa el mismo almacén directamente:
- `registrarIntento`: `(await almacenIntentos.increment(clave)).totalHits > LIMITE_INTENTOS`.
- El descuento del éxito: `almacenIntentos.decrement(clave)`.

Así los dos logins suman sobre la misma clave y el mismo almacén. `rateLimit` llama a `almacenIntentos.init({ windowMs })` al crearse, y eso fija la ventana también para GraphQL.

No se crea un segundo `rateLimit` con el mismo almacén: la versión 7 lo prohíbe (`ERR_ERL_STORE_REUSE`). GraphQL llama a los métodos del almacén sin un limitador propio.

En los tests, `almacenIntentos.resetAll()` deja el contador en cero entre casos. Lo usan `tests/seguridad-sesion-limite.test.ts`, en cada test, y CA-11 en `tests/seguridad-sesion-graphql.test.ts`, al empezar y al terminar.

### 4. Regeneración de la sesión en el login (dec. 32) y logout

- `crearSesion` llama a `destruirSesion(req)` antes de generar el id nuevo. Si la petición trae una cookie `sid` de una sesión anterior, esa sesión se borra del almacén, y la cookie vieja deja de servir (CA-3). La cookie nueva reemplaza a la anterior en el navegador porque tiene el mismo nombre y el mismo `path`.
- Esa llamada va dentro de un `try/catch` que ignora solo `URIError`, el error de `leerCookies` ante una cookie mal codificada, para que no impida el login (dec. 40). Quedan dos huecos documentados en esa decisión: con una cookie así, la sesión anterior no se borra, y toda ruta que lea la sesión responde 500.
- **Este cambio afecta también al login del REST**, que usa el mismo `crearSesion` (proposal, Impact). CA-3 se prueba por los dos lados.
- `cerrarSesion(req, res)` hace `destruirSesion(req)` y `res.clearCookie('sid', { path: '/' })`. El `logout` de GraphQL la llama y devuelve `true`, con sesión o sin ella (CA-12 a CA-14). El `logout` del REST no cambia: sigue con su `proteccionCsrf` y su propio `clearCookie`.
- La protección CSRF del `logout` de GraphQL es la `csrfPrevention` de `servidor-graphql`. Este change no agrega código para eso: CA-15 y CA-16 lo prueban sobre `logout`.

Las cookies llegan bien al cliente aunque se seteen dentro de un resolver. `expressMiddleware` copia en `res` solo las cabeceras de Apollo (`content-type` y otras), y no toca el `Set-Cookie` que puso `res.cookie`. Lo comprueban CA-1, CA-3 y CA-13.

### 5. Alias y máximo por operación (CA-10 y CA-11)

- **CA-11:** usa `MAXIMO_ALIAS` de `src/graphql/maximoAlias.ts`, que vale 5 (dec. 36).
  - El test importa la constante y arma `MAXIMO_ALIAS + 1` alias de `login` **con credenciales válidas**. Si alguno se ejecutara, crearía una sesión y setearía una cookie.
  - Comprueba que la respuesta tenga `BAD_USER_INPUT`, sin `data`, sin `Set-Cookie` y con el mismo tamaño de `sesiones`.
  - Repite la operación con credenciales inválidas y comprueba por el comportamiento que no sumó ningún intento: 5 `login` inválidos sueltos responden `UNAUTHENTICATED` y el sexto responde `TOO_MANY_REQUESTS`. Con credenciales válidas no se podría ver, porque un `login` exitoso descuenta su intento.
  - Si el grupo cambia el máximo, el test lo sigue sin editarlo.
  - El rechazo lo hace la regla de validación de `servidor-graphql`, antes de ejecutar ningún campo. Este change no agrega código para CA-11.
- **CA-10 (opción A, dec. 39):** `login` es `Usuario!`. En graphql-js, cuando un campo de mutación no nulo falla, el error sube hasta la raíz y **corta los campos siguientes**: `data` queda en `null`.
  - Comprobado con graphql 16: en `mutation { a: login … b: login … c: login … }` con tres logins inválidos se ejecuta uno solo.
  - Por eso una operación con varios `login` inválidos ejecuta solo el primero y suma **un** intento fallido. La spec se corrigió en ese sentido (CA-10), y el esquema no cambia.
  - El bloqueo se mantiene: al llegar a 5 intentos fallidos, los `login` siguientes responden `TOO_MANY_REQUESTS`.
  - Este change no agrega código para CA-10: el corte lo hace graphql-js, y el conteo es el de la sección 3.

### 6. Tests

Hay tres archivos (proposal, Impact). Los tests se nombran `CA-N: <comportamiento>`.
- `tests/sesion.test.ts` (`npm test`): CA-1, CA-2, CA-7 (código y mensaje), CA-12 a CA-14 y CA-20 a CA-23.
- `tests/seguridad-sesion-graphql.test.ts` (`test:seguridad`): CA-3 (GraphQL y REST), CA-4 a CA-6, CA-11 y CA-15 a CA-19.
- `tests/seguridad-sesion-limite.test.ts` (`test:seguridad`): CA-7 (suma al contador), CA-8, CA-9 y CA-10. Cada test empieza con `almacenIntentos.resetAll()`.

Por qué el archivo del límite va aparte: `node --test` corre cada archivo en su propio proceso, y el `MemoryStore` vive en memoria. Los intentos fallidos de un archivo no afectan a otro. `tests/sesion.test.ts` y `tests/seguridad-sesion-graphql.test.ts` hacen como mucho 3 intentos fallidos cada uno, menos que el límite.

Los usuarios se crean con `crearUsuarioDePrueba(username, password, rol)` de `tests/helpers.ts` y se borran al final. Así los tests no dependen de las contraseñas de la carga inicial (AUTH-13). La sesión vencida de CA-22 se arma con `sesiones.set(id, { …, expiraEn: Date.now() - 1000 })`, como en `tests/sesion-expiracion.test.ts`.

## Risks / Trade-offs

- **CA-10 depende de que `login` siga siendo `Usuario!`** (sección 5, dec. 39). Si el esquema lo hiciera nulable, cada alias se ejecutaría y sumaría un intento, y CA-10 fallaría. Es lo buscado: el test avisa del cambio.
- **Varios `login` exitosos con alias** en una operación crean varias sesiones, y llegan varios `Set-Cookie` con el mismo nombre. El navegador se queda con el último, y las demás sesiones quedan en el almacén hasta que vencen (30 minutos). Como mucho son 5 por operación (dec. 36), y cada una exige credenciales válidas. Se acepta.
- **El contador vive en memoria del proceso.** Se pierde al reiniciar, y no se comparte entre varias instancias. Es igual que el REST de hoy.
- **`req.ip` detrás de un proxy:** sin `trust proxy`, todas las peticiones que pasen por un proxy comparten la IP del proxy. Hoy la app corre en Docker local sin proxy. Es igual que el REST de hoy.
- **Dec. 32 cambia el login del REST.** Un cliente que hacía login dos veces con la misma cookie ahora pierde la sesión anterior, que es lo buscado. El panel no lo nota, porque cada login reemplaza la cookie.

## Open Questions

Resueltas por el grupo:
- **CA-10:** opción A. La spec se corrige (CA-10 y el texto de su requisito) y `login` sigue siendo `Usuario!`. Queda registrada como dec. 39.
- **Zod:** se instala en la tarea 1.3, con la versión exacta.
- **GraphQL Code Generator:** fuera de este change.

No quedan preguntas abiertas.
