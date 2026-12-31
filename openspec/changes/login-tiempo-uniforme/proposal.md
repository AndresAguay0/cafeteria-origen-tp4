# Proposal

## Why

`autenticar` (`src/services/usuarios.service.ts`) devuelve `null` sin llamar a `bcrypt.compare` cuando el usuario no existe o no tiene contraseña guardada. Con un usuario existente y una contraseña incorrecta, en cambio, ejecuta un `compare` de costo 10. El código y el mensaje ya son iguales en los dos casos (dec. 16 y 33), pero el tiempo de respuesta permite saber qué usuarios existen (falla 17). `autenticar` la usan el `login` de GraphQL y `POST /api/auth/login`, así que los dos logins tienen el mismo problema.

## What Changes

- `autenticar` ejecuta siempre un único `bcrypt.compare`. Si el usuario no existe o su contraseña guardada está vacía, compara la contraseña enviada contra un hash ficticio y devuelve `null`.
- El hash ficticio se calcula una sola vez por proceso, con `bcrypt.hashSync` sobre un valor aleatorio de `crypto.randomBytes` y con `SALT_ROUNDS`, así que tiene el mismo costo que los hashes que guarda la app. Se calcula al importar el módulo y se guarda en una constante que reutilizan todas las peticiones. No hay ningún hash ni contraseña escritos en el código.
- No cambian el código, el mensaje ni el estado HTTP de ningún login, ni el límite de intentos.
- Los criterios de aceptación son CA-1 a CA-6 en `specs/login-tiempo-uniforme/spec.md`. Se verifican espiando `bcrypt.compare`, sin medir tiempos.

Fuera de alcance:
- Medir o garantizar tiempos de respuesta. Los criterios prueban que se ejecuta el mismo trabajo, no que tarde lo mismo (ver `design.md`).
- Igualar el costo de hashes guardados con otro costo (por ejemplo, los usuarios de prueba con costo 12).
- Cambiar el esquema, la base, las dependencias o el front.

## Capabilities

### New Capabilities
- `login-tiempo-uniforme`: el login hace el mismo trabajo de verificación con un usuario inexistente que con una contraseña incorrecta, tanto por GraphQL como por REST.

### Modified Capabilities

Ninguna. Los requisitos de `sesion` sobre el login inválido (código y mensaje genéricos) no cambian.

## Impact

- Código: `src/services/usuarios.service.ts` (`autenticar` y el hash ficticio).
- Test nuevo: `tests/seguridad-login-tiempo.test.ts`, en `test:seguridad`, en un archivo aparte porque provoca logins fallidos. Se agrega a las selecciones `security` (de 15 a 16) y `root` (de 41 a 42) de `tests/vitest/fixtures/approved-node-selections.json` en el mismo PR.
- **Toca la autenticación y los errores del login: revisar.**
