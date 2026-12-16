# Design

## Context

Ver `proposal.md` (Why) y `specs/administracion/spec.md` (requisitos CA-1 a CA-28).

Estado actual (rama `feat/administracion`, desde `dev`, con `servidor-graphql`, `autorizacion-rol`, `sesion` y `resenas` ya integrados):
- El esquema ya declara `usuarios`, `cambiarRol`, `reportePorOrigen` y `probarConexion`. Sin resolver, las cuatro responden `INTERNAL_SERVER_ERROR`, porque sus campos no admiten nulos.
- `requerirRol(ctx, 'ADMIN')` (`src/graphql/seguridad.ts`) devuelve el usuario de la sesión o lanza `UNAUTHENTICATED` o `FORBIDDEN`. El mismo archivo tiene `normalizarRol`, el único lugar que traduce el enum `Rol` al valor de la base. No está exportada.
- `validar(esquema, datos)` (`src/graphql/validacion.ts`) valida con Zod y lanza `BAD_USER_INPUT`.
- `src/services/usuarios.service.ts`: `listar`, `actualizar` y `cambiarPassword` devuelven la fila completa, con el hash. Solo los usa `src/routes/admin.routes.ts`.
- `src/services/reportes.service.ts`: `ventasPorVariedad(variedad)` está parametrizada, pero no filtra por fecha, no fija el orden y exige la variedad.
- El ping está dentro de la ruta `POST /api/admin/probar-conexion`, sin service, sin lista blanca y sin tiempo máximo.
- Las sesiones están en el `Map` `sesiones` (`src/middleware/sesion.ts`). Cada una guarda una copia del usuario, con su rol.

## Goals / Non-Goals

**Goals:**
- Las cuatro operaciones por GraphQL, solo para ADMIN.
- Resolvers delgados: controlan el rol, validan con Zod, llaman al service y convierten el resultado en el error con su código.
- Quitar el hash de las tres respuestas REST sin cambiar nada más en ellas.

**Non-Goals:**
- Las otras nueve operaciones de administración del esquema (proposal, Fuera de alcance).
- Cambiar las rutas REST. `src/routes/` no se modifica: el hash se quita en el service.
- Cambiar el esquema GraphQL, la base de datos o las dependencias.
- GraphQL Code Generator: los argumentos salen de los esquemas de Zod, como en `sesion` y `resenas`.

## Decisions

### 1. Resolvers

Las cuatro operaciones empiezan con `requerirRol(ctx, 'ADMIN')`, antes de validar la entrada (CA-1 y CA-2).

- `src/graphql/resolvers/query.ts`:
  - `usuarios`: devuelve `usuarios.listar()`.
  - `reportePorOrigen`: valida los argumentos y devuelve `reportes.reportePorOrigen(filtros)`.
- `src/graphql/resolvers/mutation.ts`:
  - `cambiarRol`: sección 2.
  - `probarConexion`: valida el host y devuelve `conexion.probarConexion(host)`, sin modificar el resultado.
- El tipo `Usuario` usa el resolver que ya existe. `ReporteOrigen` y `ResultadoPing` no necesitan uno: los services devuelven objetos con los nombres del esquema.

### 2. `cambiarRol`: orden de las comprobaciones

1. **Rol:** `const admin = requerirRol(ctx, 'ADMIN')`.
2. **Validar con Zod:** id y rol (sección 5). Si falla, `BAD_USER_INPUT`.
3. **Propio rol:** si el id es el de `admin`, `FORBIDDEN`. Va en el resolver, como fija la dec. 26, y no consulta la base (CA-7).
4. **Cambiar:** `usuarios.cambiarRol(id, rol)`. Si devuelve `null`, el resolver lanza `NOT_FOUND` (CA-8).

`normalizarRol` pasa a exportarse para traducir el enum, en lugar de repetir la traducción.

### 3. Usuarios y sesiones

En `src/services/usuarios.service.ts`:
- `listar`, `actualizar` y `cambiarPassword` pasan de `SELECT *` y `RETURNING *` a una lista fija de columnas: `id, username, rol, nombre, creado_en`. Así el hash no sale de la base, y las rutas REST dejan de devolverlo sin modificarse (CA-26 a CA-28).
- Su tipo de retorno pasa a `UsuarioSinClave`, que es `Omit<Usuario, 'password'>` y se agrega en `src/tipos.ts`. Si alguien intenta usar `password` ahí, no compila.
- `buscarPorUsername` y `autenticar` no cambian: el login necesita el hash.
- `cambiarRol(id, rol)`, nueva: llama a `actualizar(id, { rol })` y, si el usuario existe, cierra sus sesiones. Las dos cosas van juntas en el service para que no se pueda cambiar el rol por esta función sin cerrar las sesiones.

En `src/middleware/sesion.ts`, `cerrarSesionesDe(usuarioId)`, nueva: recorre `sesiones` y borra las de ese usuario (dec. 44). Primero se guarda el rol y después se cierran las sesiones: si la base falla, no se cierra ninguna.

**Alternativa descartada:** actualizar el rol dentro de cada sesión abierta. Evita el login nuevo, pero la dec. 44 pide cerrarlas.

### 4. Reporte por origen

En `src/services/reportes.service.ts`, `reportePorOrigen({ origen, desde, hasta })`, nueva. `ventasPorVariedad` no cambia. Una sola consulta parametrizada, en la que un filtro `null` no limita:

```sql
SELECT pr.variedad, pr.nombre AS producto,
       SUM(pi.cantidad) AS unidades,
       ROUND(SUM(pi.cantidad * pi.precio_unitario)) AS facturado
  FROM pedido_items pi
  JOIN pedidos p ON p.id = pi.pedido_id
  JOIN productos pr ON pr.id = pi.producto_id
 WHERE pr.variedad IS NOT NULL
   AND ($1::text IS NULL OR pr.variedad = $1)
   AND ($2::date IS NULL OR p.creado_en >= ($2::date::timestamp AT TIME ZONE $4))
   AND ($3::date IS NULL OR p.creado_en < (($3::date + 1)::timestamp AT TIME ZONE $4))
 GROUP BY pr.id, pr.variedad, pr.nombre
 ORDER BY pr.variedad, pr.nombre
```

- **Zona:** `$4` es `America/Argentina/Buenos_Aires`, una constante del service. No depende de la zona del contenedor ni de la base, que están en UTC. Comprobado con cuatro fechas en los bordes: entran la primera y la última del período, y quedan afuera las de un segundo antes y un segundo después.
- **Extremo `hasta`:** se compara con el comienzo del día siguiente, para incluir el día completo.
- **Números:** PostgreSQL devuelve las sumas como texto. El service las convierte con `Number`. `ROUND` está porque `facturado` es `Int` y la columna admite decimales; hoy ningún ítem los tiene.
- **Estado:** no se filtra por `estado`, así que los cancelados suman (CA-15).

### 5. Validación con Zod

| Entrada | Esquema | Criterios |
|---|---|---|
| `usuarioId` | El mismo del id de `eliminarResena`: solo dígitos, de 1 a 2147483647 | CA-9 |
| `rol` | `z.enum(['ADMIN', 'BARISTA', 'MOZO', 'CLIENTE'])` | CA-5 y CA-10 |
| `origen` | `z.enum(['Brasil', 'Colombia', 'Etiopía']).nullish()` | CA-17 y CA-18 |
| `desde`, `hasta` | `z.iso.date()`, más un `refine` que exige `0001-01-01` o posterior, `.nullish()` | CA-19 a CA-21 |
| Período | `refine` sobre el objeto: `desde` no es posterior a `hasta` | CA-21 |
| `host` | `z.enum(SERVIDORES_PERMITIDOS)` | CA-22 a CA-24 |

- **Id:** el esquema se saca de `esquemaEliminarResena` a una constante compartida en `mutation.ts`. El comportamiento de `eliminarResena` no cambia.
- **Fechas:** `z.iso.date()` de Zod 4.6.7 exige `AAAA-MM-DD` y que la fecha exista. Comprobado: rechaza `2026-02-30`, `2027-02-29` y `2026-1-5`, y acepta `2028-02-29`.
- **Año 0000:** Zod lo acepta, pero PostgreSQL falla (error 22008) y saldría como `INTERNAL_SERVER_ERROR`. Por eso el `refine`.
- **Comparar fechas como texto** es válido, porque el formato tiene ancho fijo.
- **Rol:** un valor fuera del enum lo rechaza GraphQL antes del resolver. Zod lo repite para obtener el tipo sin `any` ni conversiones.

Los mensajes los fija `formatError` según el código (dec. 30).

### 6. Prueba de conexión

`src/services/conexion.service.ts`, nuevo:

- `SERVIDORES_PERMITIDOS = ['proveedor.origen.com', '127.0.0.1']` (dec. 43). La comparación es exacta, sin recortar ni pasar a minúsculas.
- `ejecutarComando(comando: string, argumentos: readonly string[], tiempoMaximoMs = 10_000): Promise<ResultadoPing>`: ejecuta el proceso con `spawn` y `shell: false`, y junta la salida.
- `probarConexion(host: ServidorPermitido): Promise<ResultadoPing>`: llama a `ejecutarComando('ping', ['-c', '3', host])`, con el tiempo por defecto. El tipo del parámetro es la unión de los dos hosts, así que un texto sin validar no compila.

Qué devuelve `ejecutarComando`:

| Caso | `error` |
|---|---|
| Termina con código 0 y sin stderr | `null` |
| Escribe en stderr, por ejemplo porque el nombre no existe | El texto de stderr |
| Termina con otro código y sin stderr | `El host no respondió.` |
| Supera el tiempo máximo | `Se superó el tiempo máximo de la prueba.` |

- **Corte:** un temporizador propio mata el proceso con `SIGKILL`. Se prefirió a la opción `timeout` de `spawn` para distinguir el corte de otra señal. Comprobado: con un proceso que no termina y 200 ms de máximo, corta a los 215 ms.
- **El ping tarda:** contra `127.0.0.1`, unos 2 segundos. Contra un host que no contesta, BusyBox espera hasta 10 segundos más después del último envío, así que ese caso termina en el corte.
- **Si el ejecutable no existe**, la promesa se rechaza y la respuesta es `INTERNAL_SERVER_ERROR`: es una falla del servidor, no de la entrada.
- **`comando` y `tiempoMaximoMs` son parámetros para poder probar el corte** (CA-25). `ejecutarComando` no recibe nunca datos del cliente: el resolver solo llama a `probarConexion`, con un host de la lista.

La ruta REST conserva su propio código: no cambia en este change, y CMD-02 de `check:security` busca `spawn` en ese archivo.

### 7. Tests

Dos archivos, con `node:test` y la app real. Los tests se nombran `CA-N: <comportamiento>`, uno por criterio.
- `tests/administracion.test.ts` (`npm test`): CA-3, CA-5, CA-8, CA-11, CA-12, CA-14 a CA-17, CA-19, CA-20 y CA-22. Son 12.
- `tests/seguridad-administracion-graphql.test.ts` (`test:seguridad`): CA-1, CA-2, CA-4, CA-6, CA-7, CA-9, CA-10, CA-13, CA-18, CA-21 y CA-23 a CA-28. Son 16.

Cómo se arman:
- **Usuarios:** se insertan por SQL, con nombres `sec_adm_*`, y se borran al terminar por nombre. Nunca se cambia el rol ni la contraseña de un usuario existente.
- **Sesiones:** con `sesiones.set(...)`, con el id real del usuario insertado. Solo CA-27 y CA-28 hacen un login, para comprobar la contraseña nueva. Es exitoso, así que no suma intentos.
- **Pedidos:** se insertan por SQL con un `cliente` propio y `creado_en` en mayo de 2001, donde la base no tiene pedidos. Se borran al terminar por cliente, y sus ítems se borran en cascada. Las horas se escriben con `-03:00` explícito, para no calcular lo esperado con la misma función que se prueba.
- **Productos:** los del reporte se insertan por SQL, con nombres `sec_adm_*` e inactivos, para que no aparezcan en el catálogo. Se borran al terminar, después de los pedidos.
- **"No se ejecuta ningún ping":** se espía `spawn` con `mock.method(childProcess, 'spawn')`, sin reemplazarlo, y se comprueba que no se llame. Comprobado: el espía ve las llamadas del service.
- **CA-22** usa el ping real contra `127.0.0.1`.
- **CA-25** llama a `ejecutarComando` con un proceso de Node que no termina y un máximo de 200 ms. No sale a la red. Comprueba que el proceso haya terminado y que `error` tenga el motivo. El paso a la respuesta de GraphQL queda cubierto por CA-22, porque el resolver devuelve el resultado sin modificarlo.
- **Ningún test hace ping a `proveedor.origen.com`.**

## Risks / Trade-offs

- **El REST permite saltear reglas nuevas** (proposal, Riesgos): propio rol, host sin lista blanca y reportes sin sesión.
- **Sesión abierta durante el cambio:** si el usuario afectado inicia sesión entre que se lee su fila y se guarda el rol nuevo, podría quedar una sesión con el rol anterior, hasta 30 minutos. Es una ventana muy corta y se acepta.
- **Sesiones en memoria:** el cierre alcanza solo a las del proceso actual. La app corre en uno solo.
- **Varios pings a la vez:** un ADMIN puede lanzar hasta 5 por operación (dec. 36). Las mutaciones se ejecutan en serie, así que una operación puede tardar hasta 50 segundos.
- **Salida del ping:** `salida` y `error` muestran texto del sistema operativo, solo a ADMIN y para dos hosts fijos. Es lo que fija la dec. 8.
- **Archivos compartidos:** pedidos y catálogo también van a modificar `query.ts` y `mutation.ts`, e `infra-testing`, los scripts de `package.json`. Quien integre segundo tiene que conservar las dos partes.

## Open Questions

Ninguna.
