# Spec Delta

## Purpose

Define que el login haga el mismo trabajo de verificación con un usuario inexistente o sin contraseña guardada que con una contraseña incorrecta, para que el tiempo de respuesta no permita saber qué usuarios existen (falla 17). Rige para el `login` de GraphQL y para `POST /api/auth/login`, porque los dos usan `autenticar`.

## ADDED Requirements

### Requirement: Un único bcrypt.compare en todo login que llega a autenticar
Todo login que pase la validación de la entrada SHALL ejecutar exactamente una llamada a `bcrypt.compare` con la contraseña enviada, exista o no el usuario. Si el usuario no existe o su contraseña guardada está vacía, la comparación MUST hacerse contra un hash ficticio de costo `SALT_ROUNDS`, y el login MUST rechazarse aunque la comparación diera `true`. Los códigos, mensajes y estados HTTP del login inválido MUST NOT cambiar (dec. 16 y 33).

#### Scenario: CA-1 login de GraphQL con usuario inexistente compara contra el hash ficticio
- **GIVEN** que no existe el usuario `sec_tiempo_inexistente`
- **WHEN** se ejecuta la mutación `login` con ese usuario y una contraseña no vacía
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión."
- **AND** `bcrypt.compare` se llamó exactamente una vez durante el login
- **AND** su primer argumento es la contraseña enviada
- **AND** su segundo argumento empieza con `$2a$10$` o `$2b$10$`

#### Scenario: CA-2 login de GraphQL con contraseña incorrecta compara contra el hash guardado
- **GIVEN** el usuario `sec_tiempo_existente` con una contraseña conocida
- **WHEN** se ejecuta la mutación `login` con ese usuario y otra contraseña
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión."
- **AND** `bcrypt.compare` se llamó exactamente una vez durante el login
- **AND** su primer argumento es la contraseña enviada
- **AND** su segundo argumento es el hash guardado de `sec_tiempo_existente`

#### Scenario: CA-3 login del REST con usuario inexistente compara contra el hash ficticio
- **GIVEN** que no existe el usuario `sec_tiempo_inexistente`
- **WHEN** se envía `POST /api/auth/login` con ese usuario, una contraseña no vacía y el token CSRF
- **THEN** la respuesta tiene estado 401 y el cuerpo `{ "error": "Usuario o contraseña incorrectos." }`
- **AND** `bcrypt.compare` se llamó exactamente una vez durante el login
- **AND** su primer argumento es la contraseña enviada
- **AND** su segundo argumento empieza con `$2a$10$` o `$2b$10$`

#### Scenario: CA-4 login de un usuario con contraseña guardada vacía compara contra el hash ficticio
- **GIVEN** el usuario `sec_tiempo_sin_clave` con `password` igual a `''` en la base
- **WHEN** se ejecuta la mutación `login` con ese usuario y una contraseña no vacía
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión."
- **AND** `bcrypt.compare` se llamó exactamente una vez durante el login
- **AND** su segundo argumento empieza con `$2a$10$` o `$2b$10$`, y no es `''`

#### Scenario: CA-6 un login con usuario inexistente se rechaza aunque compare diera true
- **GIVEN** que no existe el usuario `sec_tiempo_inexistente`, y `bcrypt.compare` se reemplaza con un espía que devuelve `true`
- **WHEN** se ejecuta la mutación `login` con ese usuario y una contraseña no vacía
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión."
- **AND** `bcrypt.compare` se llamó exactamente una vez

### Requirement: El hash ficticio se calcula una sola vez
El hash ficticio SHALL calcularse una sola vez por proceso y reutilizarse en cada login. MUST NOT recalcularse en cada petición.

#### Scenario: CA-5 dos logins con usuarios inexistentes usan el mismo hash ficticio
- **GIVEN** que no existen los usuarios `sec_tiempo_inexistente` ni `sec_tiempo_inexistente_2`
- **WHEN** se ejecuta la mutación `login` con cada uno, uno después del otro
- **THEN** las dos respuestas tienen un error con `extensions.code` `UNAUTHENTICATED`
- **AND** `bcrypt.compare` se llamó una vez en cada login
- **AND** el segundo argumento es el mismo en las dos llamadas
