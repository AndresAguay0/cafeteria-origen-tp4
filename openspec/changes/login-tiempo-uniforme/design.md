# Design

## Context

Ver `proposal.md` (Why) y `specs/login-tiempo-uniforme/spec.md` (requisitos CA-1 a CA-6).

Estado actual (`dev`, `9716bd8`):
- `src/services/usuarios.service.ts`, `autenticar`: busca el usuario con `buscarPorUsername` (consulta parametrizada). Si no existe o `password` está vacío, devuelve `null` en la línea 72 sin llamar a `bcrypt.compare`. Si existe, compara en la línea 75.
- `SALT_ROUNDS = 10` en `usuarios.service.ts` y en `src/inicializar.ts`. Todos los hashes que guarda la app tienen costo 10.
- `usuarios.password` es `TEXT NOT NULL`, pero puede ser `''`. Ese caso entra por la misma rama que el usuario inexistente.
- Llaman a `autenticar` el `login` de GraphQL (`src/services/sesion.service.ts:44`) y `POST /api/auth/login` (`src/routes/auth.routes.ts:29`). Los dos rechazan antes la entrada vacía, sin llamar a `autenticar`.
- Respuestas de un login inválido: GraphQL, `UNAUTHENTICATED` con "Necesitás iniciar sesión." (dec. 33). REST, 401 con "Usuario o contraseña incorrectos.".
- Límite de intentos: 5 fallidos por IP en 15 minutos, compartido entre REST y GraphQL en `almacenIntentos` (`src/middleware/limiteLogin.ts`, dec. 35).
- `bcryptjs` se importa como `import bcrypt from "bcryptjs"`. El proyecto compila a CommonJS: el service y los tests ven el mismo objeto del módulo, y el service lee `bcrypt.compare` en cada llamada.

## Goals / Non-Goals

**Goals:**
- Que un login con un usuario inexistente o sin contraseña guardada ejecute el mismo trabajo que uno con una contraseña incorrecta: un `bcrypt.compare` contra un hash de costo `SALT_ROUNDS`.
- Que valga para GraphQL y REST sin tocar los resolvers ni las rutas.

**Non-Goals:**
- Medir o garantizar tiempos de respuesta.
- Igualar el tiempo de la entrada vacía, que se rechaza antes de autenticar. No depende de si el usuario existe, así que no permite enumerar usuarios.
- Igualar el costo de hashes guardados con otro costo.
- Cambiar códigos, mensajes, estados HTTP o el límite de intentos.

## Decisions

### 1. Un único `compare` en todos los caminos

`autenticar` queda así:

1. Busca el usuario.
2. Elige el hash: el guardado si el usuario existe y su `password` no está vacío, y si no, el hash ficticio.
3. Llama una vez a `bcrypt.compare(password, hash)`.
4. Devuelve el usuario solo si existe, tiene contraseña guardada y `compare` dio `true`.

La condición del punto 4 no depende solo del resultado de `compare`. Así, aunque una contraseña llegara a coincidir con el hash ficticio, igual se devuelve `null`.

Alternativa descartada: llamar a `compare` en la rama del `return null` y mantener las dos ramas. Funciona igual, pero deja dos llamadas que se pueden separar en un cambio futuro. Con una sola llamada eso no puede pasar.

### 2. Hash ficticio: aleatorio, calculado al importar, con `SALT_ROUNDS`

- Se calcula al importar el módulo con `bcrypt.hashSync(randomBytes(32).toString("hex"), SALT_ROUNDS)`, con `randomBytes` de `node:crypto` (no es una dependencia nueva), y se guarda en una constante `string` del módulo. Todas las peticiones reutilizan el mismo valor.
- No se escribe ningún literal con forma de hash ni ninguna contraseña en el código (AGENTS.md). El valor aleatorio no se guarda en ningún lado, así que nadie lo conoce.
- El costo sale de `SALT_ROUNDS`: si cambia, el hash ficticio cambia con él.

Alternativa descartada: un literal `$2a$10$...` en el código. Es un valor con forma de credencial y su costo puede dejar de coincidir con `SALT_ROUNDS`.

### 3. Verificación sin medir tiempos

Un test que compare tiempos sería inestable: depende de la carga del contenedor, y la diferencia que hay que detectar es de decenas de milisegundos. En cambio, se espía `bcrypt.compare` con `t.mock.method(bcrypt, "compare")` de `node:test`. Sin una implementación propia, el espía llama al `compare` real, así que el login funciona igual. `t.mock` lo restaura al terminar cada test. Ya se usa este mismo patrón con `childProcess.spawn` en `seguridad-administracion-graphql.test.ts`.

Cada criterio comprueba:
- que `compare` se llamó exactamente una vez durante el login;
- su primer argumento (la contraseña enviada);
- su segundo argumento: el hash guardado (CA-2) o un hash con prefijo `$2a$10$` o `$2b$10$` distinto del guardado (CA-1, CA-3 y CA-4);
- la respuesta, que no cambia.

CA-5 compara el segundo argumento de dos logins con usuarios inexistentes. Si son iguales, el hash ficticio no se recalcula en cada petición.

CA-6 reemplaza `compare` con `t.mock.method(bcrypt, "compare", async () => true)`, un espía que devuelve `true` sin comparar. El login con un usuario inexistente igual tiene que rechazarse, y `compare` tiene que haberse llamado exactamente una vez. Así se prueba el punto 4 de la decisión 1: el rechazo no depende solo del resultado de `compare`.

Límite de los criterios: prueban que se ejecuta el mismo trabajo, no que tarde lo mismo. Si los hashes guardados tuvieran otro costo, `compare` seguiría tardando distinto. Hoy no pasa en la app, porque todo se guarda con `SALT_ROUNDS`.

### 4. Archivo y datos de los tests

- `tests/seguridad-login-tiempo.test.ts`, en `test:seguridad`. Va en un archivo aparte porque provoca logins fallidos, igual que `seguridad-login.test.ts`.
- Se agrega a `security` (de 15 a 16) y a `root` (de 41 a 42) en `tests/vitest/fixtures/approved-node-selections.json`, en orden alfabético. `functional` no cambia.
- `almacenIntentos.resetAll()` corre antes de cada test y al final del archivo. Los seis criterios suman 7 logins fallidos y el límite es 5. Sin el reinicio, el último respondería `TOO_MANY_REQUESTS` en vez del rechazo que se quiere probar.
- Usuarios con prefijo `sec_`, que borra `limpiarDatosDePrueba` en el `after`:
  - `sec_tiempo_existente`, con `crearUsuarioDePrueba` (CA-2). El test lee el hash guardado de la base para compararlo.
  - `sec_tiempo_sin_clave`, insertado con `password = ''` por una consulta parametrizada (CA-4).
  - `sec_tiempo_inexistente` y `sec_tiempo_inexistente_2`, que se borran al empezar para asegurar que no existan (CA-1, CA-3 y CA-5).
- El login de GraphQL se hace con la mutación `login`, y el de REST con el helper `login` de `tests/helpers.ts`, que agrega el token CSRF.

## Risks / Trade-offs

- **Costo al importar:** importar `usuarios.service.ts` ejecuta un `bcrypt.hashSync` de costo 10, que bloquea el proceso unos 70 ms una sola vez al arrancar. Pasa también en cada archivo de test que importe la app.
- **Costos distintos entre hashes guardados:** fuera de alcance (ver decisión 3).
- **Espía sobre un módulo CommonJS:** si el proyecto pasara a ESM, `mock.method` sobre el import por defecto podría dejar de interceptar las llamadas del service. Los tests fallarían en rojo; no darían un falso verde, porque exigen exactamente una llamada.

## Migration Plan

No hay migración de datos ni configuración nueva. El hash ficticio se genera solo al arrancar la app, así que alcanza con reconstruir el contenedor (`docker compose up -d --build`). Cada arranque genera un hash ficticio distinto, y eso no afecta a nadie porque no se guarda. Para volver atrás, se revierte el commit `feat:`.
