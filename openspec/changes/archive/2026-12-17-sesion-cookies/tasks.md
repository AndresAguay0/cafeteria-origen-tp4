# Tasks

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite fuera del repo.
  - Esperado: todo en verde. Si `npm test` o `typecheck` fallan porque faltan `vitest.config.ts` o `tsconfig.vitest.json` en la imagen, informarlo y no seguir hasta que se resuelva en otro PR.
- [x] 1.2 Crear `tests/seguridad-sesion-cookies.test.ts` y agregarlo a `test:seguridad` en `package.json`. En el mismo paso, agregarlo a `security` y a `root` en `tests/vitest/fixtures/approved-node-selections.json`. Reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que el script ejecute el archivo y que CA-2 de `infra-testing` siga en verde.

Los tests se verifican con `docker compose exec app node --import tsx --test tests/seguridad-sesion-cookies.test.ts`. No vale un rojo por un error de carga, de tipos o de conexión a la base.

- [x] 1.3 Test (rojo): `CA-1: reconoce la sesión aunque haya otra cookie mal codificada`. Un caso por orden de las cookies. Verificar que falle porque las respuestas son 500.
- [x] 1.4 Test (rojo): `CA-2: trata una cookie sid mal codificada como una petición sin sesión`. Verificar que falle porque las respuestas son 500.
- [x] 1.5 Test: `CA-3: sigue decodificando una cookie bien codificada`. Pasa desde el principio.
- [x] 1.6 Test (rojo): `CA-4: login por GraphQL funciona con una cookie mal codificada`. Verificar que falle por `INTERNAL_SERVER_ERROR`.
- [x] 1.7 Test: `CA-5: login por REST funciona con una cookie mal codificada`. Pasa desde el principio: comprueba la cookie `sid` nueva con `GET /api/auth/yo`, sin enviar la cookie mal codificada.
- [x] 1.8 Test (rojo): `CA-6: login borra la sesión anterior aunque haya una cookie mal codificada`. Un caso por API y por orden, y cada uno informa su nombre. Verificar que por REST falle porque la sesión anterior sigue en `sesiones`, y por GraphQL por `INTERNAL_SERVER_ERROR`.
- [x] 1.9 Test (rojo): `CA-7: logout sin sesión funciona con una cookie mal codificada`. Verificar que falle porque las respuestas son 500.
- [x] 1.10 Test (rojo): `CA-8: logout cierra la sesión aunque haya otra cookie mal codificada`. Un caso por API y por orden. Por REST, el token de la sesión va en `x-csrf-token`. Verificar que falle porque las respuestas son 500.
- [x] 1.11 Test (rojo): `CA-9: una cookie mal codificada no saltea el control anti-CSRF del logout por REST`. Comprueba el mensaje exacto y que la sesión siga en `sesiones`. Verificar que falle porque responde 500 en lugar de 403.

## 2. Implementación

- [x] 2.1 En `leerCookies` (`src/middleware/sesion.ts`), ignorar solo la cookie que lanza `URIError` y volver a lanzar cualquier otro error. Verificar que CA-1 a CA-9 pasen.
- [x] 2.2 En `crearSesion`, quitar el `try/catch` de la dec. 40 y su comentario. Verificar que CA-4, CA-5 y CA-6 sigan en verde, igual que CA-3 de `sesion` por GraphQL y por REST.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos modificados.
- [x] 3.2 Correr `docker compose exec app npm test`. Esperado: los mismos tests que en 1.1, en verde, incluido CA-2 de `infra-testing`.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: los tests de 1.1 más los 9 de este change, en verde. Comparar por nombre: no se pierde ni cambia de estado ninguno.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔.
- [x] 3.5 Reiniciar con `docker compose restart app` y verificar en el servidor real, con la cookie `x=%`, que `GET /api/auth/yo` responda 401 y que `yo` por GraphQL devuelva `null`.
- [x] 3.6 Verificar que no quede el usuario de prueba en la base. Si queda, informarlo y no borrarlo sin confirmación.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: sesion-cookies`: dec. 47, proposal, specs, design y tareas.
  2. `test: sesion-cookies (rojo)`: la suite nueva, `package.json` y `approved-node-selections.json`.
  3. `feat: sesion-cookies (verde)`: grupo 2.
- En el PR, indicar que el change toca la sesión, los permisos y los errores, que CA-3 y CA-5 pasan desde el principio y que se actualizó la referencia de suites de `infra-testing`.

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 | 2.1 |
| CA-2 | 1.4 | 2.1 |
| CA-3 | 1.5 (pasa desde el principio) | ya existe |
| CA-4 | 1.6 | 2.1 |
| CA-5 | 1.7 (pasa desde el principio) | ya existe |
| CA-6 | 1.8 | 2.1 |
| CA-7 | 1.9 | 2.1 |
| CA-8 | 1.10 | 2.1 |
| CA-9 | 1.11 | 2.1 |
