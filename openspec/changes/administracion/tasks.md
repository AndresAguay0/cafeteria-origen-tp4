# Tasks

El grupo 1 tiene un ítem por criterio. El grupo 2 agrupa la implementación por operación, y la tabla del final relaciona cada CA con sus tareas.

**Antes del grupo 1:** la consigna pide que el grupo apruebe la especificación en un PR antes de implementar. No empezar hasta que esté aprobado e integrado en `dev` el PR con `proposal.md`, la spec, `design.md` y este archivo. Los grupos 1 a 3 van en una rama nueva, `feat/administracion-impl`, y en otro PR.

## 1. Tests en rojo

### Preparación

- [x] 1.1 Registrar la línea de base en `feat/administracion-impl`: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los totales y los nombres de los tests, por suite, para el PR.
  - Esperado, según el cierre de `resenas`: `npm test` 78 de 78, `test:seguridad` 70 de 70, `check:security` en ✔ con 37/37 críticos y `typecheck` sin errores.
  - Si antes se integra otro change con tests, como `resenas-rest-admin`, los totales suben. Anotar los que salgan y sumar los de este change sobre esos.
  - Si algo falla, informarlo antes de seguir.
  - Hecho sobre `21cee31`: los cuatro comandos coinciden con lo esperado: `npm test` 78/78, `test:seguridad` 70/70, `check:security` en ✔ con 37/37 críticos y `typecheck` sin errores. Los 3 recomendados pendientes son los mismos (AUTH-13, AUTH-15 y CFG-05). La lista de nombres por suite está guardada fuera del repo, para el PR.
  - `tests/auth.test.ts` vuelve a guardar la contraseña de los usuarios `func_*` en cada corrida, con otro hash. Ya pasaba antes de este change. Por eso 3.6 los excluye de la comparación.
- [x] 1.2 Crear:
  - vacíos, `tests/administracion.test.ts` y `tests/seguridad-administracion-graphql.test.ts`, el primero en el script `test` y el segundo en `test:seguridad` de `package.json`;
  - `src/services/conexion.service.ts`, con el tipo `ResultadoPing` y la firma de `ejecutarComando`. La función provisoria no ejecuta nada y devuelve `salida` vacía y `error` en `null`. Así CA-25 falla por la aserción y no por un error de carga.

  Reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que cada script sume un test (79 y 71) y que `typecheck` no tenga errores.
  - Hecho: `npm test` 79/79 y `test:seguridad` 71/71 con los archivos vacíos. Comparado por nombre con 1.1, ningún test falta ni cambió de estado. `typecheck` sin errores.

Los tests en rojo se verifican corriendo cada archivo directamente, sin reconstruir la imagen:
- `docker compose exec app node --import tsx --test tests/administracion.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-administracion-graphql.test.ts`

Salvo que el ítem diga otra cosa, cada test tiene que fallar porque la operación no tiene resolver y responde `INTERNAL_SERVER_ERROR`. No vale un rojo por un error de carga, de tipos o de conexión a la base.

### `tests/administracion.test.ts` (`npm test`)

- [x] 1.3 Test (rojo): `CA-3: usuarios devuelve todos los usuarios con su rol`. Inserta un usuario por rol, uno sin nombre. Compara los ids y su orden con los de la base. Verificar que falle.
- [x] 1.4 Test (rojo): `CA-5: cambiarRol guarda y devuelve el rol nuevo`. Un caso por cada rol. Comprueba la respuesta y el valor en minúsculas en la base. Verificar que falle.
- [x] 1.5 Test (rojo): `CA-8: rechaza un usuario inexistente con NOT_FOUND`. Con el id 2147483647. Verificar que falle.
- [x] 1.6 Test (rojo): `CA-11: cambiarRol cierra todas las sesiones del usuario afectado`. Con dos sesiones de un ADMIN. Comprueba `yo` y `usuarios` con las dos cookies. Verificar que falle.
- [x] 1.7 Test (rojo): `CA-12: cambiarRol no cierra las sesiones de otros usuarios`. Comprueba `yo` con la cookie del ADMIN y la de un tercero. Verificar que falle.
- [x] 1.8 Test (rojo): `CA-14: reportePorOrigen devuelve unidades y facturado por producto`. Dos pedidos del mismo producto con precios unitarios distintos. Verificar que falle.
- [x] 1.9 Test (rojo): `CA-15: los pedidos cancelados suman en el reporte`. Un pedido `entregado` y uno `cancelado`. Verificar que falle.
- [x] 1.10 Test (rojo): `CA-16: reportePorOrigen no incluye productos sin variedad`. Un período con pastelería y otro sin pedidos. Verificar que falle.
- [x] 1.11 Test (rojo): `CA-17: reportePorOrigen filtra por origen`. Con cada origen, sin `origen` y con `null`. Verificar que falle.
- [x] 1.12 Test (rojo): `CA-19: el período incluye los dos días completos en hora de Argentina`. Cuatro pedidos en los bordes, con `-03:00` explícito y cantidades distintas, para saber cuáles suman. Verificar que falle.
- [x] 1.13 Test (rojo): `CA-20: reportePorOrigen acepta un solo extremo`. Tres días con cantidades distintas, acotados a los productos de prueba. Repite cada caso con `null` en el otro extremo. Verificar que falle.
- [x] 1.14 Test (rojo): `CA-22: probarConexion devuelve el resultado del ping`. Con el ping real contra `127.0.0.1`. Verificar que falle.

### `tests/seguridad-administracion-graphql.test.ts` (`test:seguridad`)

- [x] 1.15 Test (rojo): `CA-1: rechaza las operaciones de administración sin sesión con UNAUTHENTICATED`. Las cuatro operaciones con datos válidos, y las tres con argumentos también con datos inválidos. El rol del usuario de prueba no cambia y `spawn` no se llama. Verificar que falle.
- [x] 1.16 Test (rojo): `CA-2: rechaza las operaciones de administración con otro rol con FORBIDDEN`. Los mismos casos, con CLIENTE, MOZO y BARISTA. Verificar que falle.
- [x] 1.17 Test: `CA-4: rechaza pedir la contraseña con BAD_USER_INPUT`. Con los campos `password` y `contrasena`. **Pasa desde el principio**: el esquema no tiene esos campos. Anotarlo en el PR.
- [x] 1.18 Test (rojo): `CA-6: un CLIENTE no puede darse el rol ADMIN`. Comprueba también la base y `yo`. Verificar que falle.
- [x] 1.19 Test (rojo): `CA-7: un ADMIN no puede cambiar su propio rol`. Con `CLIENTE` y con `ADMIN`. Comprueba también la base. Verificar que falle.
- [x] 1.20 Test (rojo): `CA-9: rechaza un usuarioId mal formado con BAD_USER_INPUT`. Casos: `0`, `-1`, `abc`, `1.5`, `1e1`, vacío y `2147483648`. Los roles de la base no cambian. Verificar que falle.
- [x] 1.21 Test: `CA-10: rechaza un rol fuera del enum con BAD_USER_INPUT`. Con `SUPERADMIN` y `admin`. **Pasa desde el principio**: lo rechaza GraphQL. Anotarlo en el PR.
- [x] 1.22 Test (rojo): `CA-13: un cambio de rol rechazado no cierra sesiones`. Con los dos intentos de la spec. Comprueba `yo` con las dos cookies. Verificar que falle.
- [x] 1.23 Test (rojo): `CA-18: rechaza un origen inválido con BAD_USER_INPUT`. Casos: `Perú`, `brasil`, vacío y el `UNION` de la spec. Verificar que falle.
- [x] 1.24 Test (rojo): `CA-21: rechaza fechas inválidas con BAD_USER_INPUT`. Los casos de la spec en `desde` y en `hasta`, y `desde` posterior a `hasta`. Verificar que falle.
- [x] 1.25 Test (rojo): `CA-23: rechaza un host fuera de la lista con BAD_USER_INPUT`. Los casos de la spec. `spawn` no se llama. Verificar que falle.
- [x] 1.26 Test (rojo): `CA-24: rechaza un comando inyectado con BAD_USER_INPUT`. Los casos de la spec. `spawn` no se llama y la respuesta no repite el valor enviado. Verificar que falle.
- [x] 1.27 Test (rojo): `CA-25: corta un ping que supera el tiempo máximo`. Llama a `ejecutarComando` con un proceso de Node que no termina y 200 ms de máximo. Tiene que fallar porque la función provisoria de 1.2 devuelve `error` en `null`. Verificar que falle.
- [x] 1.28 Test (rojo): `CA-26: GET /api/admin/usuarios no devuelve el hash`. Tiene que fallar porque la respuesta trae `password`. Verificar que falle.
- [x] 1.29 Test (rojo): `CA-27: PUT /api/admin/usuarios/:id no devuelve el hash`. Cambia el nombre y la contraseña de un usuario de prueba. Tiene que fallar porque la respuesta trae `password`. Verificar que falle.
- [x] 1.30 Test (rojo): `CA-28: POST /api/admin/cambiar-contrasena no devuelve el hash`. Con un ADMIN de prueba. Tiene que fallar porque la respuesta trae `password`. Verificar que falle.
- [x] 1.31 Correr `docker compose exec app npm run typecheck` y verificar que los dos archivos de tests compilen sin errores. Anotar en el PR el resultado del rojo: 26 tests fallan y pasan solo CA-4 y CA-10. Verificar que no queden usuarios, pedidos ni sesiones de prueba.
  - Hecho: `administracion.test.ts` tiene 12 de 12 en rojo, y `seguridad-administracion-graphql.test.ts`, 14 en rojo y 2 en verde (CA-4 y CA-10). Los rojos son aserciones: 22 reciben `INTERNAL_SERVER_ERROR` de una operación sin resolver, CA-25 recibe `error` en `null` y CA-26 a CA-28 reciben `password`. `typecheck` sin errores. No quedan usuarios, productos ni pedidos de prueba en la base, y las sesiones se cierran al terminar cada archivo.
  - Sin test: el valor por defecto de 10 segundos de `ejecutarComando` y que el ping use `spawn` con `shell: false`. Se revisan en el código en 2.5.

## 2. Implementación (verde)

- [x] 2.1 Quitar el hash en `src/services/usuarios.service.ts`: lista fija de columnas en `listar`, `actualizar` y `cambiarPassword`, y tipo `UsuarioSinClave` en `src/tipos.ts` (design, sección 3). No modificar `buscarPorUsername`, `autenticar` ni `src/routes/`. Verificar que pasen CA-26 a CA-28.
  - Las columnas van escritas en cada consulta y no en una constante, porque SQLI-01 de `check:security` no admite `${...}` dentro del SQL.
- [x] 2.2 `usuarios` en `query.ts` (design, sección 1). Verificar que pase CA-3 y que CA-4 siga en verde.
- [x] 2.3 `cambiarRol` en `mutation.ts`, `usuarios.cambiarRol` en el service, `cerrarSesionesDe` en `src/middleware/sesion.ts` y `normalizarRol` exportada (design, secciones 2, 3 y 5). Verificar que pasen CA-5 a CA-9 y CA-11 a CA-13, que CA-10 siga en verde y que `tests/seguridad-resenas-graphql.test.ts` siga en verde, por el esquema de id compartido.
- [x] 2.4 `reportePorOrigen` en `query.ts` y en `src/services/reportes.service.ts`, sin modificar `ventasPorVariedad` (design, secciones 4 y 5). Verificar que pasen CA-14 a CA-21.
- [x] 2.5 `probarConexion` en `mutation.ts`, y `ejecutarComando`, `probarConexion` y `SERVIDORES_PERMITIDOS` en `src/services/conexion.service.ts` (design, sección 6). Verificar que pasen CA-22 a CA-25.
  - Revisado en el código lo que no tiene test: `tiempoMaximoMs = 10_000` por defecto y `spawn` con `shell: false`. Comprobado también al ejecutarlo: sin indicar el tiempo, corta a los 10 segundos con `SIGKILL`.
- [x] 2.6 Correr los dos archivos completos y verificar que queden en verde: 12 de 12 y 16 de 16. CA-1 y CA-2 pasan recién acá, porque recorren las cuatro operaciones.
  - Hecho: `administracion.test.ts` 12/12 y `seguridad-administracion-graphql.test.ts` 16/16, con CA-1 y CA-2 en verde. No quedan procesos de ping ni de prueba en el contenedor.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que termine sin errores. Verificar con `grep -nw "any"` que no haya `any` como tipo en los archivos que este change crea o modifica en `src` y `tests`.
  - Hecho: sin errores y sin `any` en los 10 archivos.
- [x] 3.2 Correr `docker compose exec app npm test` y verificar que todo quede en verde. Esperado: los de 1.1 más 12, 90 en total si la base es 78. Comparar por nombre con 1.1: no se pierde ni cambia de estado ninguno.
  - Hecho: 90/90. Los 78 de 1.1 siguen en verde y los 12 nuevos son los de este change.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad` y verificar que todo quede en verde. Esperado: los de 1.1 más 16, 86 en total si la base es 70. Comparar por nombre con 1.1.
  - Hecho: 86/86. Los 70 de 1.1 siguen en verde y los 16 nuevos son los de este change.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔ con los mismos críticos que en 1.1.
  - Hecho: ✔ 37/37, con los mismos controles y los mismos 3 recomendados pendientes que en 1.1.
- [x] 3.5 Verificar que no cambió lo que está fuera de alcance: `git diff --stat dev -- src/routes src/public src/graphql/schema.graphql docker package-lock.json` no muestra nada.
  - Hecho: no muestra nada.
- [x] 3.6 Verificar que los tests no dejaron datos: no quedan usuarios ni productos `sec_adm_*`, ni pedidos de 2001, y los usuarios que ya existían conservan su rol y su contraseña, sin contar los `func_*` (ver 1.1).
  - Hecho: no quedan datos de prueba. Los 5 usuarios que no son `func_*` conservan su rol y su contraseña. `pedidos` creció 5 filas con `npm test`, por tests anteriores a este change.

## Workflow follow-up

- PR 1, la especificación (rama `feat/administracion`):
  1. `docs: decisiones 43 a 46 (administración)`.
  2. `spec: administracion`: `proposal.md` y la spec.
  3. `spec(administracion): design y tareas`: `design.md` y este archivo.
- PR 2, la implementación (rama `feat/administracion-impl`, desde `dev` con el PR 1 integrado):
  1. `test: administracion (rojo)`: grupo 1.
  2. `feat: administracion (verde)`: grupo 2.
  3. `refactor:` si hace falta.
- En el resumen del PR 2, indicar que el change toca validación, permisos y errores, para revisión.
- Anotar en el PR 2:
  - los tests que pasan desde el principio: CA-4 y CA-10;
  - los riesgos de `proposal.md` y `design.md`, sobre todo que el REST permite saltear reglas nuevas;
  - que CMD-03 de `check:security` da ✔ por un comentario y no por una lista blanca en el REST;
  - que la tabla `pedidos` crece 5 filas con cada `npm test`, por tests anteriores a este change.

## Criterios → tareas

| CA | Archivo | Test (rojo) | Verde |
|---|---|---|---|
| CA-1 | `seguridad-administracion-graphql.test.ts` | 1.15 | 2.6 |
| CA-2 | `seguridad-administracion-graphql.test.ts` | 1.16 | 2.6 |
| CA-3 | `administracion.test.ts` | 1.3 | 2.2 |
| CA-4 | `seguridad-administracion-graphql.test.ts` | 1.17 (pasa desde el principio) | el esquema |
| CA-5 | `administracion.test.ts` | 1.4 | 2.3 |
| CA-6 | `seguridad-administracion-graphql.test.ts` | 1.18 | 2.3 |
| CA-7 | `seguridad-administracion-graphql.test.ts` | 1.19 | 2.3 |
| CA-8 | `administracion.test.ts` | 1.5 | 2.3 |
| CA-9 | `seguridad-administracion-graphql.test.ts` | 1.20 | 2.3 |
| CA-10 | `seguridad-administracion-graphql.test.ts` | 1.21 (pasa desde el principio) | el esquema |
| CA-11 | `administracion.test.ts` | 1.6 | 2.3 |
| CA-12 | `administracion.test.ts` | 1.7 | 2.3 |
| CA-13 | `seguridad-administracion-graphql.test.ts` | 1.22 | 2.3 |
| CA-14 | `administracion.test.ts` | 1.8 | 2.4 |
| CA-15 | `administracion.test.ts` | 1.9 | 2.4 |
| CA-16 | `administracion.test.ts` | 1.10 | 2.4 |
| CA-17 | `administracion.test.ts` | 1.11 | 2.4 |
| CA-18 | `seguridad-administracion-graphql.test.ts` | 1.23 | 2.4 |
| CA-19 | `administracion.test.ts` | 1.12 | 2.4 |
| CA-20 | `administracion.test.ts` | 1.13 | 2.4 |
| CA-21 | `seguridad-administracion-graphql.test.ts` | 1.24 | 2.4 |
| CA-22 | `administracion.test.ts` | 1.14 | 2.5 |
| CA-23 | `seguridad-administracion-graphql.test.ts` | 1.25 | 2.5 |
| CA-24 | `seguridad-administracion-graphql.test.ts` | 1.26 | 2.5 |
| CA-25 | `seguridad-administracion-graphql.test.ts` | 1.27 | 2.5 |
| CA-26 | `seguridad-administracion-graphql.test.ts` | 1.28 | 2.1 |
| CA-27 | `seguridad-administracion-graphql.test.ts` | 1.29 | 2.1 |
| CA-28 | `seguridad-administracion-graphql.test.ts` | 1.30 | 2.1 |
