# Proposal

## Why

`probarConexion` ejecuta `ping` con `spawn(comando, argumentos, { shell: false })` (`src/services/conexion.service.ts`, línea 38), y el resolver solo deja pasar los hosts de la lista blanca (dec. 43). Los tests actuales cubren la lista blanca (CA-23 y CA-24 de `tests/seguridad-administracion-graphql.test.ts`) y el corte por tiempo (CA-25), pero ninguno comprueba cómo se ejecuta el proceso. Si alguien cambia `shell: false` por `shell: true`, o pasa a `exec`, ningún test falla: con `127.0.0.1` el ping responde igual. Es la segunda defensa de la falla 20 y hoy no tiene un test directo.

## What Changes

- Se agrega un test de seguridad que espía `child_process.spawn` con `t.mock.method` y llama a `probarConexion` por GraphQL como ADMIN, con el host `127.0.0.1`.
- El test comprueba que hay una sola llamada a `spawn`, con el programa `ping`, los argumentos `['-c', '3', '127.0.0.1']` (el host como un elemento propio) y opciones cuyo `shell` es `false` o no está.
- El criterio de aceptación es el CA-1 en `specs/probar-conexion-sin-shell/spec.md`.
- El test nace en verde, porque el código ya usa `shell: false`. La sección 3 de `tasks.md` comprueba que falla si se cambia a `shell: true`.

Fuera de alcance:
- Cambiar `src/`. Se espera que el test pase con el código actual.
- La lista blanca y el corte por tiempo, que ya cubren CA-23, CA-24 y CA-25 de `tests/seguridad-administracion-graphql.test.ts`.
- `POST /api/admin/probar-conexion` (`src/routes/admin.routes.ts`, línea 243). Es REST, valida solo el formato y no la lista blanca. La dec. 43 rige para GraphQL.
- El espía de módulo de `tests/seguridad-administracion-graphql.test.ts` (línea 89), que no se toca.

## Capabilities

### New Capabilities
- `probar-conexion-sin-shell`: `probarConexion` ejecuta el ping sin shell, con el host como argumento separado.

### Modified Capabilities

Ninguna.

## Impact

- Test nuevo: `tests/seguridad-probar-conexion.test.ts`, en `test:seguridad`. Usa una sesión ADMIN abierta en el `Map` `sesiones`, un usuario con prefijo propio que se borra en `after` y `t.mock.method(childProcess, 'spawn')`, que envuelve el original: el ping se ejecuta de verdad contra `127.0.0.1`.
- `tests/vitest/fixtures/approved-node-selections.json`: `security` pasa de 17 a 18 y `root`, de 45 a 46; `functional` no cambia (valores contados en `dev` en `cea26ec`).
- Sin cambios en `src/`, el esquema GraphQL, la base ni las dependencias.
- Toca seguridad (ejecución de comandos, falla 20): hay que revisarlo junto con el resto.

## Riesgos

- **El mock depende de cómo se importa `spawn`:** el service usa `import { spawn } from 'child_process'`, que en CommonJS se resuelve en cada llamada sobre el objeto del módulo, así que `t.mock.method` lo intercepta. El espía de `tests/seguridad-administracion-graphql.test.ts` ya funciona así. Si el service pasa a guardar una referencia propia de `spawn` al cargar, el espía deja de ver la llamada y el test falla por falta de llamadas, no en falso verde.
- **Ping real:** el test ejecuta `ping -c 3 127.0.0.1` dentro del contenedor, igual que el CA-22 de `tests/administracion.test.ts`. No depende de la red externa.
- **Conteo del fixture:** los números de `security` y `root` dependen del orden de merge con otros changes. El conteo final se ajusta después del último merge.
