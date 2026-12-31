# Diseño de los límites de profundidad y costo

## Context

- `src/graphql/servidor.ts` ya aplica `maximoAlias(MAXIMO_ALIAS)` como regla de validación (dec. 36).
- `formatError` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT` (dec. 31) y usa un mensaje fijo por código (dec. 30). El de `TOO_MANY_REQUESTS` es "Demasiados intentos. Probá más tarde.".
- `productos`, `pedidos`, `resenas` y `Mesa.pedidos` aceptan `limit` de 1 a 100, con 50 por defecto (dec. 9).
- Las consultas del panel y de la barra están en los designs de `frontend-admin` y `frontend-barra`. El front todavía usa REST.

El diseño se probó con un prototipo fuera del repo, con `@apollo/server` 4.13.0 y `graphql` 16.15 en Node 26. Hay que repetir la comprobación en Node 22 al implementar.

## Goals / Non-Goals

**Goals:**

- Rechazar una operación demasiado profunda o costosa antes de ejecutar cualquier campo.
- Calcular el costo con los valores reales de las variables.
- Aceptar las consultas previstas del panel y de la barra.

**Non-Goals:**

- Medir el tiempo o las consultas SQL de cada operación.
- Sumar el costo de varias peticiones de un mismo cliente.
- Validar el rango de `limit`, que le corresponde a cada resolver.

## Decisions

### 1. Profundidad: regla de validación propia

`maximaProfundidad(maximo)` va en `src/graphql/maximaProfundidad.ts`, con la constante `MAXIMA_PROFUNDIDAD = 6`. Sigue la forma de `maximoAlias.ts` y se suma a `validationRules`.

- El campo raíz vale 1 y cada nivel de campos suma 1. Las hojas cuentan: `{ yo { id } }` tiene profundidad 2.
- Un fragmento no suma nivel: cuentan los campos que contiene.
- La profundidad de cada fragmento se guarda, para recorrerlo una sola vez. Los fragmentos en recorrido se marcan para no entrar en un bucle; el ciclo lo rechaza la regla estándar.
- Apollo marca el error como `GRAPHQL_VALIDATION_FAILED` y `formatError` lo convierte en `BAD_USER_INPUT`, con HTTP 400.

Alternativa descartada: `graphql-depth-limit`. Agrega una dependencia, y la regla propia es corta.

### 2. Costo: plugin de Apollo

`maximoCosto(maximo)` va en `src/graphql/maximoCosto.ts`, con la constante `MAXIMO_COSTO = 1000`. Es un `ApolloServerPlugin<Contexto>` que calcula el costo en `didResolveOperation` y se suma a `plugins`.

No puede ser una regla de validación, por dos motivos comprobados:

- Una regla no recibe los valores de las variables, y las consultas del front envían `limit` como variable.
- Apollo reemplaza el código de cualquier error de validación por `GRAPHQL_VALIDATION_FAILED`.

`didResolveOperation` corre después de la validación y antes de ejecutar. Corre en cada petición, también cuando Apollo reutiliza un documento ya validado. Si una operación supera los dos límites, responde el error de profundidad.

### 3. Fórmula del costo

| Elemento | Costo |
|---|---|
| Campo sin subcampos, incluido `__typename` | 1 |
| Campo con subcampos, sin argumento `limit` | 1 + costo de sus campos |
| Campo con argumento `limit` en el esquema | 1 + `limit` × costo de sus campos |

- **Valor de `limit`:** el escrito en la consulta o el de la variable, con su valor por defecto si lo tiene. Si se omite o es `null`, vale el valor por defecto del esquema, 50.
- **Valores fuera de rango:** para el cálculo, más de 100 cuenta como 100 y menos de 1 cuenta como 1. Así un valor negativo no descuenta costo, y el resolver sigue respondiendo `BAD_USER_INPUT`.
- **Variables inválidas:** si no se pueden convertir a su tipo, el plugin no calcula nada. Apollo rechaza la operación con `BAD_USER_INPUT` antes de ejecutarla.
- **Listas sin `limit`** (`items`, `usuarios`, `variedades` y los reportes): no multiplican, porque el esquema no dice cuántos elementos traen.
- **Fragmentos:** cada uso suma el costo del fragmento, que se calcula una sola vez.
- **`@skip` y `@include`:** no se evalúan. Los campos cuentan siempre.
- El cálculo se corta al superar el máximo.

`limit` se lee con `getVariableValues` y `valueFromAST` de `graphql`.

### 4. Errores

| Límite | `extensions.code` | HTTP | Mensaje |
|---|---|---|---|
| Profundidad | `BAD_USER_INPUT` | 400 | "Los datos enviados no son válidos." |
| Costo | `TOO_MANY_REQUESTS` | 429 | "La consulta supera el costo permitido." |

El plugin lanza `ErrorCosto`, una subclase de `GraphQLError` con `code` `TOO_MANY_REQUESTS` y `http: { status: 429 }`. Sin ese `status`, Apollo responde 500.

`formatError` reconoce `ErrorCosto` con `instanceof` antes de buscar el mensaje por código. Los demás `TOO_MANY_REQUESTS`, como el del login, conservan "Demasiados intentos. Probá más tarde.". El mensaje no incluye el costo calculado, el máximo ni nombres de campos.

La dec. 49 suma este mensaje a los fijos de la dec. 30, así que el requisito "Respuestas de error sin datos internos" de `servidor-graphql` se sigue cumpliendo.

### 5. Valores medidos

Medidos sobre el esquema actual, con los `limit` previstos en cada design:

| Consulta | `limit` | Profundidad | Costo |
|---|---|---|---|
| `ConsultarBarra` (dos listas) | 50 | 4 | 802 |
| `ConsultarPedidosAdmin` | 50 / 100 | 3 | 351 / 701 |
| `ConsultarProductosAdmin` | 50 / 100 | 3 | 303 / 603 |
| `ConsultarResenasAdmin` | 50 / 100 | 2 | 201 / 401 |
| `ConsultarResumenAdmin` | 5 | 3 | 44 |
| `ConsultarProductoEdicion` | – | 3 | 11 |
| `ConsultarReportesAdmin` | – | 2 | 10 |
| `ConsultarVentasPorOrigen` | – | 2 | 5 |
| `ConsultarUsuariosAdmin` | – | 2 | 5 |
| `ObtenerCatalogo` (sitio) | 50 | 3 | 401 |
| `MedirPedidos` (CA-13 de `dataloader-pedidos`) | 20 | 4 | 181 |
| `{ pedidos { mesa { pedidos { id } } } }` | 50 | 4 | 2601 |

Las mutaciones del panel y de la barra cuestan 4 como máximo, con profundidad 2.

Con un costo máximo de 100 se rechazaban la barra, tres listados del panel y consultas de tests que ya existen. Con 1000 pasan todas, y se rechaza un listado de pedidos dentro de otro con los `limit` por defecto.

### 6. Introspección

`__schema` y `__type` no suman profundidad ni costo, y tampoco sus subcampos. La consulta estándar tiene profundidad 15 y, sin la exención, costo 220: con el límite de 6, las herramientas de desarrollo no podrían leer el esquema. Los demás campos de la misma operación cuentan como siempre.

La exención no reactiva la introspección en producción (dec. 38). En desarrollo, la regla estándar `MaxIntrospectionDepthRule` de `graphql` sigue rechazando las listas de introspección muy anidadas.

### 7. Estrategia de test

`tests/seguridad-limites-consulta.test.ts` usa `crearApp({ typeDefs, resolvers })` con el esquema real, leído de `src/graphql/schema.graphql`, y resolvers de prueba que cuentan sus ejecuciones y devuelven listas vacías, `null` o ceros. Así se prueban las consultas del panel y de la barra aunque sus resolvers no existan, sin usar la base.

- CA-9 usa la app real para el rechazo de `resenas`, que valida `limit` antes de consultar la base.
- CA-15 usa la app de prueba con un resolver de `login` que lanza `TOO_MANY_REQUESTS`.
- Los documentos del panel y de la barra se copian de sus designs. Si un design cambia, hay que actualizar el test.
- CA-1, CA-4, CA-10, CA-11, CA-12 y CA-15 pasan desde el principio: comprueban que los límites no rechacen de más.

## Risks / Trade-offs

- [1000 deja poco margen para la barra: 802 con 50 pedidos por estado] → pedir 100 por estado cuesta 1602 y se rechaza. Si el grupo cambia la consulta, vuelve a medirla.
- [100 productos con todos sus campos cuestan 1201] → ninguna consulta prevista lo hace. Avisar a Alesio, porque CA-12 de `catalogo-productos` usa `limit` 100 y el test tiene que pedir menos campos.
- [Las listas sin `limit` cuentan como un solo elemento] → `items` tiene 20 como máximo en los pedidos nuevos. `usuarios` y los reportes exigen ADMIN.
- [El límite es por operación, no por cliente] → repetir consultas aceptadas sigue siendo posible. Queda fuera de este change.
- [El front muestra el mensaje del servidor, pero la barra trata todo `TOO_MANY_REQUESTS` como un límite de intentos] → la consulta de la barra no supera el costo, así que no debería pasar.
- [`sesion-cookies` también agrega una suite a `package.json` y a la referencia de `infra-testing`] → el segundo change que se implemente conserva las dos.

## Open Questions

Ninguna.
