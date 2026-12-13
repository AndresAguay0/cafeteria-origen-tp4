# Proposal

## Why

La API GraphQL reemplaza al REST del TP4, y el inicio de sesión, el cierre de sesión y la consulta del usuario actual tienen que existir como operaciones GraphQL (funcionalidad 8 de la consigna). El REST corrigió varias fallas en estas operaciones: inyección SQL en el login (VUL-01), fuerza bruta (VUL-14), sesiones que no expiran (VUL-17, falla 15), enumeración de usuarios (VUL-19, falla 17) y un logout que no borraba la sesión del servidor. Al pasar a GraphQL esas correcciones no se pueden perder, y aparecen riesgos propios de GraphQL: CSRF sobre el endpoint único (falla 8) y varios intentos de login en una sola operación usando alias (falla 26).

## What Changes

- `login(usuario, contrasena): Usuario!`: verifica las credenciales con `usuarios.autenticar` (consulta parametrizada y bcrypt) y crea la sesión con la misma cookie `sid` del TP4 (HttpOnly, SameSite=Lax).
  - Si la petición trae una cookie `sid` de una sesión anterior, esa sesión se borra antes de crear la nueva (dec. 32).
  - Credenciales inválidas: `UNAUTHENTICATED` con "Necesitás iniciar sesión.", igual para un usuario inexistente, una contraseña incorrecta y un payload de inyección SQL (dec. 16 y 33).
  - Entrada vacía: `BAD_USER_INPUT`, validada con Zod.
  - Límite de 5 intentos fallidos cada 15 minutos por IP: `TOO_MANY_REQUESTS` (VUL-14). **Un solo contador por IP para el login del REST y el de GraphQL**, así no se puede alternar entre los dos para duplicar los intentos. Los logins exitosos no cuentan. Cada `login` con alias dentro de una operación cuenta como un intento.
- `logout: Boolean!`: borra la sesión del servidor y la cookie `sid`. Sin sesión devuelve `true`, sin error.
  - Protección CSRF con la `csrfPrevention` de Apollo (falla 8, obligatoria): un `logout` enviado como petición simple o por GET se rechaza sin ejecutarse, con `BAD_USER_INPUT` (dec. 34).
- `yo: Usuario`: devuelve el usuario de la sesión, o `null` sin errores si no hay sesión, si venció o si la cookie no corresponde a ninguna sesión (dec. 6).
- **Cookie compartida con el TP4:** GraphQL y `/api/auth/*` usan la misma cookie `sid` y el mismo almacén de sesiones. Una sesión iniciada por un lado se reconoce y se cierra por el otro.
- Los criterios de aceptación se especifican como CA-1 a CA-23 en `specs/sesion/spec.md`.

Fuera de alcance:
- Migrar el panel (`public/`) a GraphQL. El panel sigue usando `/api/auth/*`, y por eso mantiene el mensaje "Usuario o contraseña incorrectos." (dec. 33).
- `cambiarMiContrasena` (change de usuarios).
- `csrf-token`, que sigue en REST (dec. 17).
- La regla general de máximo de alias y la traducción de `BAD_REQUEST` (dec. 34): van en `servidor-graphql`.

## Capabilities

### New Capabilities
- `sesion`: inicio y cierre de sesión, y consulta del usuario de la sesión, por GraphQL, compartiendo la sesión con el REST del TP4.

### Modified Capabilities
Ninguna.

## Impact

- **Depende de `servidor-graphql`**, que va antes:
  - `/graphql` montado con `crearContexto`.
  - `csrfPrevention` activa.
  - `formatError` con las dec. 30, 31 y 34.
  - La regla general de máximo de alias (opción A).
- Código nuevo: los resolvers de `login` y `logout` en `src/graphql/resolvers/mutation.ts`, el de `yo` en `query.ts` y el resolver de tipo `Usuario` en `usuario.ts` (rol en mayúsculas).
- Código que cambia:
  - **El borrado de la sesión anterior en el login (dec. 32) cambia también el login del REST** (`POST /api/auth/login`), porque los dos crean la sesión con el mismo código de `src/middleware/sesion.ts`. Se prueba también en REST: el escenario de CA-3 se repite contra `POST /api/auth/login`, en el mismo archivo de tests.
  - El limitador de intentos, que pasa a ser compartido entre `src/routes/auth.routes.ts` y el resolver de `login` (ver design.md).
- Reutiliza `crearSesion`, `destruirSesion` y `obtenerSesion` (`src/middleware/sesion.ts`), `usuarios.autenticar` (`src/services/usuarios.service.ts`), y `requerirSesion` y `formatError` (`src/graphql/seguridad.ts`).
- Tests nuevos:
  - `tests/sesion.test.ts`, en `npm test`: CA-1, CA-2, CA-7 (código `BAD_USER_INPUT` y mensaje), CA-12 a CA-14 y CA-20 a CA-23.
  - `tests/seguridad-sesion-graphql.test.ts`, en `test:seguridad`: CA-3 (GraphQL y REST), CA-4 a CA-6, CA-11 y CA-15 a CA-19.
  - `tests/seguridad-sesion-limite.test.ts`, en `test:seguridad`: CA-7 (suma de la entrada vacía al contador, dec. 35) y CA-8 a CA-10. Va separado porque el contador de intentos guarda estado por proceso y los intentos fallidos de CA-4 a CA-6 lo harían saltar antes de tiempo.
  - CA-7 se reparte entre los dos archivos: el código y el mensaje no dependen del contador y se prueban con los demás criterios funcionales. La suma al contador necesita provocar intentos fallidos y observar el límite, como CA-8 a CA-10, así que va en el archivo del límite, aislado del resto.
- Toca autenticación, validación y errores: se tiene que revisar en conjunto.

## Preguntas abiertas para el grupo

- **Máximo de alias por operación (falla 26):** 5 por operación, fijado por la decisión 36 de `decisiones.md`. La regla general va en `servidor-graphql`. CA-11 depende de ese número.
- **`tests/sesion-expiracion.test.ts` no lo corre ningún script de uso diario.** Solo lo corre `test:todo`, no `npm test` ni `test:seguridad`. Cubre la expiración en `obtenerSesion` y en `/api/_diagnostico`. Este change no lo agrega.
