# Design

## Context

Ver `proposal.md` (Why) y `specs/servidor-graphql/spec.md` (requisitos).

Estado actual:
- `src/app.ts` crea la app de Express y la exporta como `default`. La usan `src/server.ts` (que llama a `app.listen`), `tests/helpers.ts` y `tests/sesion-expiracion.test.ts`.
- `src/app.ts` registra `express.json({ limit: '1mb' })` y `express.urlencoded()` para toda la app, y al final `rutaNoEncontrada` para `/api` y `manejadorErrores`.
- `crearContexto` (`src/graphql/contexto.ts`) y `formatError` (`src/graphql/seguridad.ts`) existen y tienen tests unitarios (change `autorizacion-rol`).
- `src/graphql/schema.graphql` existe. Los archivos de `src/graphql/resolvers/` están vacíos: ninguna operación del esquema real tiene resolver todavía.
- Dependencias: `express` 4.22 (con `body-parser` 1.20) y `graphql` 16. `@apollo/server` no está instalado.
- El proyecto es CommonJS (`"module": "commonjs"`, `"moduleResolution": "node"`). No hay `await` en el nivel superior de un módulo.
- `docker-compose.yml` corre la app con `NODE_ENV: development`. Los tests corren dentro del contenedor (`node:22-alpine`).

## Goals / Non-Goals

**Goals:**
- Un único lugar donde se configura Apollo Server con las protecciones comunes, usado igual por la app real y por los tests.
- Probar el contexto y el manejo de errores con resolvers de prueba, sin tocar el esquema real.
- No cambiar cómo se importa la app en `src/server.ts` ni en los tests existentes.

**Non-Goals:**
- Resolvers de cada funcionalidad, DataLoader y Zod.
- GraphQL Code Generator: los resolvers de este change son de prueba y el servidor no depende de los tipos generados.
- Apagado ordenado del servidor HTTP (`ApolloServerPluginDrainHttpServer`).
- Migrar el panel (`public/`).

## Decisions

### 1. Montaje de Apollo Server 4 en `src/app.ts`

- Versión fijada **exacta**: `"@apollo/server": "4.13.0"`, sin `^`. Es la versión con la que se hizo el experimento de la dec. 34. Si se cambia de versión, hay que repetir la verificación de la sección 7.
- Integración: `expressMiddleware` de `@apollo/server/express4`, que corresponde a Express 4.
- `app.ts` deja de crear la app en el nivel superior y exporta una función:
  ```ts
  export function crearApp(opciones?: OpcionesGraphQL): Express
  export default crearApp();
  ```
  El `export default` mantiene la app real, así que `src/server.ts`, `tests/helpers.ts` y `tests/sesion-expiracion.test.ts` no cambian.
- `expressMiddleware` exige que el servidor esté iniciado, y `server.start()` es asíncrono. Como no hay `await` en el nivel superior y `crearApp` es síncrona, se usa `server.startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests()`. Ver "Arranque en segundo plano" más abajo.
- Orden en `crearApp`:
  1. `helmet` (igual que hoy).
  2. `app.use('/graphql', express.json({ limit: '100kb' }), expressMiddleware(servidor, { context: crearContexto }))`. Va **antes** del `express.json({ limit: '1mb' })` global. `body-parser` no vuelve a leer un cuerpo que ya se leyó, así que el límite que vale es el del primer parser que corre.
  3. El resto de la app sin cambios: parsers globales, estáticos, rutas `/api`, `rutaNoEncontrada` y `manejadorErrores`.
- Opciones de `ApolloServer` (código nuevo en `src/graphql/servidor.ts`):
  ```ts
  new ApolloServer<Contexto>({
    typeDefs,
    resolvers,
    formatError,                              // de seguridad.ts (dec. 30, 31 y 34)
    csrfPrevention: true,                     // default en Apollo 4; explícito (falla 8)
    allowBatchedHttpRequests: false,          // default en Apollo 4; explícito (CA-16)
    includeStacktraceInErrorResponses: false, // explícito (CA-12)
    introspection: config.nodeEnv !== 'production',
    validationRules: [maximoAlias(MAXIMO_ALIAS)],
    plugins: [ApolloServerPluginLandingPageDisabled()],
  });
  ```
  Las opciones que coinciden con el default se escriben igual, así quedan a la vista en la revisión y no dependen de que el default cambie.
- `includeStacktraceInErrorResponses` se pone en `false` aunque `formatError` ya descarta todo lo que no sea `message` y `extensions.code`. Son dos barreras: si una no alcanza, queda la otra.
- `formatError` ya convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`. Falta agregar `BAD_REQUEST` → `BAD_USER_INPUT` (dec. 34). Es el único cambio en `seguridad.ts`, y su test unitario se agrega en el archivo de este change.

**Arranque en segundo plano: prueba de la primera petición.**

Test en `tests/servidor-graphql.test.ts` (`npm test`), como parte de CA-1: `CA-1: responde la primera petición hecha justo después de crearApp`. El test llama a `crearApp(...)` dentro del propio test y, sin esperar nada, envía `{ __typename }` por POST. Espera 200 y `data.__typename` `"Query"`. Usa una app recién creada porque la app del `export default` ya tuvo tiempo de arrancar cuando se importó el módulo.

Resultado del experimento previo, hecho fuera del repositorio con `@apollo/server` 4.13.0, `express` 4.22.3 y Node v22.24.0 (imagen `node:22-alpine`, la misma del proyecto):
- **Primera petición justo después de crear la app: pasa.** Responde `200 {"data":{"__typename":"Query"}}`. `expressMiddleware` espera a que termine el arranque antes de ejecutar la petición, así que no hay carrera.
- **Error en el esquema o en los resolvers** (por ejemplo, un resolver para un campo que no existe): no se difiere. El constructor de `ApolloServer` lo lanza en el momento, así que `crearApp` falla al importar `app.ts` y la app no arranca. Es el comportamiento deseado: un esquema roto se detecta al arrancar, no en la primera petición.
- **Error de un plugin durante el arranque** (`serverWillStart` que lanza): el detalle queda en el log ("An error occurred during Apollo Server startup...") y cada petición a `/graphql` responde 500 con un error `INTERNAL_SERVER_ERROR` que pasa por `formatError`. Con el `formatError` de `seguridad.ts` sale como "Error interno.", sin el detalle. Este change no usa plugins con `serverWillStart`, así que es un caso teórico.

Si al implementar el test de la primera petición falla dentro del contenedor, este diseño se revisa antes de seguir: la alternativa es una `crearApp` asíncrona con `await server.start()`, que obliga a cambiar `src/server.ts` y la forma de importar la app en los tests.

### 2. Función que recibe los resolvers (CA-3, CA-4, CA-10 y CA-11)

`crearApp` recibe opcionalmente el esquema y los resolvers:

```ts
interface OpcionesGraphQL {
  typeDefs?: string;            // por defecto, src/graphql/schema.graphql
  resolvers?: ResolversGraphQL; // por defecto, los de src/graphql/resolvers/
}
```

- `ResolversGraphQL` se deriva del tipo de `resolvers` en las opciones de `ApolloServer<Contexto>`, sin `any` y sin importar dependencias transitivas.
- Recibe también `typeDefs` porque los resolvers de prueba necesitan campos que no existen en el esquema real. Así los tests usan un esquema chico propio, y `schema.graphql` no cambia.
- La app de prueba es la misma que la real (mismo `servidor.ts`, mismas opciones, mismas rutas REST). Solo cambian el esquema y los resolvers. Así lo que se prueba es la configuración real.

Esquema de prueba, en `tests/servidor-graphql.test.ts` y `tests/seguridad-graphql.test.ts`:
```graphql
type Query { usuarioDelContexto: String, falla: String, prohibido: String }
type Mutation { marcar: Boolean }
```

Qué prueba cada CA:
- **CA-3:** se inicia sesión por `POST /api/auth/login` sobre la app de prueba, con la cookie `sid` se consulta `usuarioDelContexto` y el resolver devuelve `ctx.usuario?.username`. Comprueba que `crearContexto` está conectado al middleware y lee la cookie de la petición.
- **CA-4:** la misma consulta sin cookie, con una cookie de una sesión vencida y con una cookie inventada. La sesión vencida se arma como en `tests/sesion-expiracion.test.ts`, con `sesiones.set(..., { expiraEn: Date.now() - 1000 })`. En los tres casos el resolver devuelve `null`, porque `ctx.usuario` es `null`.
- **CA-10:** `falla` lanza `new Error('detalle interno: tabla usuarios')`. La respuesta tiene `INTERNAL_SERVER_ERROR` con "Error interno.", y el texto "detalle interno" no aparece en ninguna parte del cuerpo.
- **CA-11:** `prohibido` lanza `GraphQLError('mensaje propio', { extensions: { code: 'FORBIDDEN' } })`. La respuesta tiene `FORBIDDEN` con "No tenés permisos para esta operación.", y "mensaje propio" no aparece en el cuerpo.

La app de prueba también sirve para los criterios que necesitan una mutación con efecto observable. El resolver de `marcar` suma uno a un contador del test:
- CA-5 a CA-8 usan `marcar` y verifican el contador: tiene que seguir igual cuando la mutación se rechaza y subir cuando se ejecuta.
- CA-12 a CA-16 usan la app de prueba por la misma razón.
- CA-1, CA-2 y CA-9 usan la app real (`export default`), porque prueban el montaje y el esquema real. La prueba de la primera petición de CA-1 usa una app recién creada (sección 1).

### 3. Introspección y Sandbox (falla 25)

- `introspection: config.nodeEnv !== 'production'`. En producción, una consulta a `__schema` o `__type` la rechaza Apollo como error de validación (`GRAPHQL_VALIDATION_FAILED`), y `formatError` la convierte en `BAD_USER_INPUT`. `__typename` no es introspección y sigue respondiendo, así que CA-1 vale en cualquier entorno.
- Sin Sandbox ni Playground en ningún entorno: `ApolloServerPluginLandingPageDisabled()` (`@apollo/server/plugin/disabled`). Playground no existe en Apollo 4. Sin el plugin, Apollo 4 sirve Sandbox en desarrollo por defecto.
- En desarrollo (`NODE_ENV=development`, el valor de `docker-compose.yml`) la introspección queda activa, para usar herramientas como el explorador del editor o un cliente GraphQL. No hay página en `GET /graphql`: un GET sin `query` responde un error `BAD_REQUEST`, que `formatError` convierte en `BAD_USER_INPUT`.
- La spec no tiene un CA de introspección. Ver Open Questions.

### 4. Sugerencias y tamaño del cuerpo (fallas 31 y 32)

> **Falla 31:** la toma este change. La cubren el requisito "Errores de validación sin sugerencias del esquema" y CA-17 de la spec.
>
> **Pendiente de confirmación del grupo:** el reparto de la falla 32 a este change todavía no está confirmado. La spec no tiene criterios para ella.

- **Sugerencias (falla 31).** `graphql-js` agrega sugerencias como "Did you mean ...?" a los mensajes de validación, y así deja ver nombres del esquema aunque la introspección esté apagada. `formatError` reemplaza el mensaje de todo error de validación por el mensaje fijo de la dec. 30 en **todos** los entornos, no solo en producción, así que las sugerencias nunca llegan al cliente. Lo exige el requisito "Errores de validación sin sugerencias del esquema" y lo prueba CA-17, con un campo, un argumento, un tipo y un valor de enum mal escritos que sí generan sugerencias. CA-9 no alcanza: `campoQueNoExiste` no se parece a ningún nombre del esquema.
- **`hideSchemaDetailsFromClientErrors` no se implementa.** La opción existe en 4.13.0 (comprobado en `dist/esm/externalTypes/constructor.d.ts`), pero `formatError` ya cubre la falla 31, y ningún criterio podría distinguir si la opción está activa o no.
- **Tamaño del cuerpo (falla 32).** `express.json({ limit: '100kb' })` solo en `/graphql` (sección 1). El resto de la app mantiene `1mb`.
- Un cuerpo de más de 100 KB lo rechaza `body-parser` **antes** de llegar a Apollo. Hoy ese error lo responde `manejadorErrores`: estado 413 y `{ "error": "request entity too large" }`. Ese formato no es GraphQL, no tiene `extensions.code` y el mensaje está en inglés. Lo mismo pasa con un JSON mal formado, que además puede repetir parte del texto enviado. Ver Open Questions.

### 5. Regla de máximo de alias (dec. 36)

- Archivo: `src/graphql/maximoAlias.ts`. Exporta `MAXIMO_ALIAS = 5` y `maximoAlias(maximo): ValidationRule` (tipo de `graphql`). Cambiar el máximo es cambiar la constante (dec. 36).
- Se registra en `validationRules` de `ApolloServer`. Corre en la validación, antes de ejecutar cualquier campo, así que una operación rechazada no ejecuta nada (CA-14 y CA-15).
- Conteo, por cada `OperationDefinition`, recorriendo su selección:
  - `Field` con `alias`: suma 1. Después se recorre su selección (los alias anidados también cuentan).
  - `InlineFragment`: se recorre su selección.
  - `FragmentSpread`: se busca el fragmento con `context.getFragment(nombre)` y se suman sus alias. **Cada spread cuenta los alias del fragmento otra vez**: un fragmento con 3 alias usado 2 veces suma 6. Es el criterio más estricto.
  - **Cada fragmento guarda su conteo.** La primera vez que se usa un fragmento se recorre su selección y se guarda su conteo de alias, acotado en `MAXIMO_ALIAS + 1`. Los spreads siguientes suman el valor guardado sin volver a recorrerlo. El total es el mismo que si se recorriera en cada spread.
  - Para no entrar en un bucle si hay fragmentos que se referencian entre sí, se lleva el conjunto de fragmentos que se están recorriendo. Si un fragmento ya está en el conjunto, no se vuelve a recorrer. El ciclo en sí lo rechaza la regla estándar `NoFragmentCycles`.
- **El recorrido se corta apenas el conteo supera `MAXIMO_ALIAS`.** Cuando el contador llega a `MAXIMO_ALIAS + 1`, se reporta el error una sola vez para esa operación y no se recorre ningún campo ni fragmento más.
  - Para decidir el rechazo alcanza con saber que se pasó el máximo. El número total no cambia la respuesta.
  - Un documento con fragmentos que se usan unos a otros varias veces puede tener una cantidad de spreads que crece de forma exponencial, aunque el texto sea chico. El corte solo no alcanza para acotar el recorrido: si el documento no tiene alias, el conteo nunca llega a `MAXIMO_ALIAS + 1`, y sin el conteo guardado por fragmento la regla recorrería todos los spreads (con 25 niveles de dos spreads cada uno, unos 33 millones). Con el conteo guardado, cada fragmento se recorre una sola vez, haya alias o no, y el trabajo de la regla crece con el tamaño del documento, no con la cantidad de spreads.
  - Si en el documento hay varias operaciones, cada una tiene su propio contador y su propio corte.
- Si se supera el máximo: `context.reportError(new GraphQLError('Demasiados alias en la operación.', { nodes: operacion }))`. `nodes` indica la operación rechazada; el cliente no recibe esa ubicación, porque `formatError` no copia `locations`. Apollo marca los errores de validación con `GRAPHQL_VALIDATION_FAILED`, y `formatError` los convierte en `BAD_USER_INPUT` con el mensaje fijo, así que el texto de la regla no llega al cliente.
- Cuentan todos los alias, de cualquier campo, incluido `__typename`. Por eso los tests de CA-13 y CA-14 pueden usar `__typename` con alias sin necesitar resolvers.

### 6. Batching desactivado

- `allowBatchedHttpRequests: false`. Es el default de Apollo 4, pero se escribe explícito.
- Un POST con un array de operaciones: Apollo responde 400 con `BAD_REQUEST`, sin ejecutar ninguna. El error pasa por `formatError` y sale como `BAD_USER_INPUT` (dec. 34). Se verifica junto con CSRF en la sección 7.

### 7. Verificación de CSRF de la dec. 34 en Node 22

El script del experimento con Node 26 no quedó en el repositorio. Esta verificación se reconstruye a partir de lo que registra la dec. 34: `@apollo/server` 4.13.0, el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`.

**Los CA de `test:seguridad` ya cubren lo mismo.** CA-5, CA-6, CA-7, CA-12 y CA-16 corren en `npm run test:seguridad` dentro del contenedor, o sea en Node 22, en cada corrida. El script `scripts/verificar-csrf.sh` sirve para una sola cosa: confirmar la dec. 34 en Node 22 contra la app real y con peticiones HTTP reales. Se corre **después de la tarea 4.2** de `tasks.md` (el cambio de `formatError` que convierte `BAD_REQUEST` en `BAD_USER_INPUT`), que es el primer momento en que puede dar ✔, y otra vez en la verificación final. No reemplaza a los tests ni forma parte de `test:seguridad` ni de `check:security`.

Se corre con una sola orden:

```sh
docker compose up -d --build && bash scripts/verificar-csrf.sh
```

El script se corre con `bash` y no tiene permisos de ejecución. `curl` corre en el host contra `localhost:${APP_PORT:-8080}`, y el servidor corre en el contenedor con Node 22. Las versiones de Node y de `@apollo/server` se leen con `docker compose exec`.

Casos que envía, con `mutation { logout }` del esquema real:

| Caso | Estado esperado | Lo rechaza |
|---|---|---|
| POST `text/plain` | 400 | `csrfPrevention` |
| POST `application/x-www-form-urlencoded` | 400 | `csrfPrevention` |
| POST `multipart/form-data` | 400 | `csrfPrevention` |
| GET sin cabecera de preflight | 400 | `csrfPrevention` |
| GET con `apollo-require-preflight: true` | 405 | Apollo: mutación solo por POST |
| POST con un array de operaciones | 400 | `allowBatchedHttpRequests: false` |

En los seis casos el código tiene que ser `BAD_USER_INPUT`, con el mensaje fijo de la dec. 30 y sin `stacktrace`. Si algún caso da `✘`, no se implementa encima: se anota el resultado y se revisa la dec. 34 con el grupo.

## Risks / Trade-offs

- **Apollo Server 4 está fuera de soporte.** La documentación oficial dice: "Apollo Server 4 has been end-of-life since January 26, 2026." y, sobre las versiones fuera de soporte, "Apollo no longer commits to providing any support for these versions." (https://www.apollographql.com/docs/apollo-server/previous-versions). Lo fija el stack de AGENTS.md. La dec. 37 mantiene 4.13.0 y acepta el riesgo de sus avisos de seguridad (ver el punto siguiente).
- **Avisos de `npm audit` con `@apollo/server` 4.13.0: riesgo aceptado (dec. 37).** `npm audit` informa `5 vulnerabilities (1 moderate, 4 high)`, que salen de tres avisos. Los paquetes `@graphql-tools/merge` y `@graphql-tools/schema` aparecen porque dependen de versiones afectadas. `npm audit` muestra `@apollo/server` como `high` porque toma la peor severidad de sus dependencias: el aviso propio de `@apollo/server` es `moderate`.
  - **GHSA-9q82-xgwf-vj6h** (`@apollo/server` `<5.5.0`, moderate): por un bug de un navegador, se pueden enviar *consultas* autenticadas con cookies sin preflight y deducir datos de la respuesta midiendo tiempos (XS-Search). Solo está corregido en 5.5.0: "Apollo is not currently providing a patch for previous major versions of Apollo Server". Las mutaciones siguen protegidas: "Apollo Server will still correctly refuse to execute _mutations_ in requests that were not preflighted". Lo prueban CA-5 y CA-6, que tienen que quedar en verde en la tarea 4.2.
  - **GHSA-7mx3-vvmw-hjmv** (`@graphql-tools/utils` `<=12.0.0`, high; versión instalada: 9.2.1): prototype pollution en `mergeDeep`. Un cliente usa alias `constructor`, `__proto__` o `prototype` para que las claves de dos subgrafos choquen al combinar resultados, y así sobrescribe `Function.prototype.call`. Es una denegación de servicio "against any supergraph that merges an object from two subgraphs". Según la lectura del código de 4.13.0, un alias del cliente no llega a `mergeDeep`:
    - `@apollo/server` 4.13.0 no llama a `mergeDeep` (no hay coincidencias en `dist/cjs` ni en `dist/esm`).
    - Lo alcanza solo de forma indirecta: `makeExecutableSchema` llama a `mergeResolvers` y `mergeExtensions`, que combinan los resolvers y las extensiones del servidor.
    - Eso pasa una sola vez, al arrancar, en el constructor de `ApolloServer`, con código del servidor y antes de recibir cualquier petición.
    - Los alias llegan después, con cada operación, que se ejecuta con `execute` de `graphql`. Ni la operación ni su respuesta pasan por `mergeDeep`.
    - Esta API es un servidor único, no un supergraph que combine resultados de subgrafos.
  - **GHSA-w5hq-g745-h8pq** (`uuid` `<11.1.1`, moderate; versión instalada: 9.0.1, dependencia de producción a través de `@apollo/server`): `v3()`, `v5()` y `v6()` no validan los límites cuando reciben un buffer de salida. Apollo 4.13.0 solo usa `v4()` sin buffer, en el plugin de página de inicio por defecto (desactivado, sección 3) y en el reporte de esquema (no se usa), y según el aviso `v4()` sí valida los límites. Nuestro código no importa `uuid`, así que queda como dependencia sin uso de la parte afectada.
  - **Mitigación:** la app corre en Docker local, sin exposición pública. La tarea 5.6 vuelve a correr `npm audit` y compara el resultado con estos tres avisos.
- **Arranque en segundo plano:** con el experimento de la sección 1, la primera petición funciona y un esquema roto hace fallar el arranque de la app. El único caso que queda es el de un plugin que falla al arrancar: `/graphql` responde un error interno mientras el resto de la app sigue levantada, y el detalle queda en el log. A cambio, no hay que cambiar `server.ts` ni cómo los tests importan la app.
- **`"moduleResolution": "node"`** no lee el campo `exports` de `package.json`. 4.13.0 trae `express4/package.json` y `plugin/disabled/package.json` para resolver esos subpaths sin `exports`, pero igual hay que comprobar con `npm run typecheck` que los tipos resuelven. Si no resuelven, se discute cambiar `moduleResolution` antes de seguir.
- **Contar alias por spread** puede rechazar operaciones legítimas que reutilizan un fragmento con alias. Con un máximo de 5 y un panel que no usa alias, se acepta.

## Open Questions

- **Falla 32:** confirmar que va en este change. Si va, agregar su CA a la spec antes de implementar. La falla 31 ya está resuelta: la toma este change, con CA-17 (sección 4).
- **Propuesta de CA para el 413 de `/graphql`:** un cuerpo de más de 100 KB responde en castellano, con `extensions.code` `BAD_USER_INPUT` y sin datos internos. Hoy lo responde `manejadorErrores` fuera del formato GraphQL ("request entity too large"). Implementarlo requiere un manejador de errores propio de `/graphql`, que podría cubrir también el JSON mal formado.
- **Propuesta de CA para la introspección en producción (falla 25):** con `NODE_ENV` `production`, una consulta a `__schema` responde `BAD_USER_INPUT` y no devuelve el esquema.
- **Alias por spread:** confirmar que un fragmento usado dos veces cuenta sus alias dos veces.
