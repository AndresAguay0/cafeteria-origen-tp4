# Diseño del cliente GraphQL

## Contexto

Las páginas actuales cargan scripts clásicos. Tanto `app.js` como `admin.js` interpretan el resultado REST mediante `res.ok`. La consigna (págs. 8 y 9) pide centralizar el transporte y tratar los errores GraphQL incluso con HTTP 200.

## Objetivo y límites

Una pantalla debe poder decidir si confirma una acción a partir de una promesa. El cliente no conoce formularios, carrito ni DOM. Cada pantalla definirá operaciones constantes con nombre y solo los campos que necesita. Las migraciones posteriores deberán comprobar que muestran `message` con `textContent` y conservan el estado ante un rechazo.

El SDL de `src/graphql/schema.graphql` permanece intacto. Fragmento de referencia para verificar sesión y pedidos en sus tipos actuales:

```graphql
type Query {
  yo: Usuario
}
type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
}
```

Es un extracto de lectura. La validación Zod, los permisos, los servicios y los loaders siguen en el servidor.

## Decisiones

### Transporte y sesión (CA-1 a CA-4)

El script clásico `src/public/js/graphql.js` publicará únicamente `globalThis.consultar(operacion, variables)`. Un ámbito privado contendrá las funciones auxiliares. Así se conserva la carga actual de scripts sin convertir las pantallas a módulos ES ni agregar una exportación exclusiva para pruebas.

Cada llamada hará un único `fetch` a `/graphql` con POST, JSON y credenciales `same-origin`. El navegador gestiona la cookie `sid` HttpOnly. El cliente no la lee ni la copia.

Cada constante contiene una sola operación nombrada. El cuerpo lleva el texto original en `query` y el objeto en `variables` (vacío si se omite). El nombre ya está en el documento. Revisar las constantes en cada migración evita incorporar un analizador GraphQL al navegador. No se interpolan valores, se agrupan operaciones ni se reintentan mutaciones automáticamente.

### Resultado y prioridad de errores (CA-5 a CA-12)

1. Si falla el transporte, rechazar con el mensaje de CA-10. Separar la lectura de JSON para que un cuerpo ilegible siga CA-11.
2. Leer el cuerpo incluso si el estado HTTP indica fallo. Debe ser un objeto. Si existe `errors`, debe ser un arreglo de objetos. Una estructura inválida sigue CA-11.
3. Con errores, usar siempre la primera entrada y descartar los datos parciales, independientemente del estado HTTP. Aplicar la política de mensajes que sigue.
4. Sin errores (campo ausente o arreglo vacío), exigir HTTP 2xx y `data` de tipo objeto, distinto de null y de un arreglo. Resolver con ese objeto, incluidos sus campos nullable. Cualquier otra combinación sigue CA-11.
5. Rechazar siempre con una instancia nativa de `Error`. Permite comprobar `instanceof Error` sin definir una clase propia. Solo los errores GraphQL llevan una propiedad adicional `extensions` con `code`. Nunca copiar el objeto original, su causa, sus trazas ni otras extensiones. La traza local de JavaScript puede existir y nunca se muestra.

### Mensajes y límites de confianza

Para `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` y `TOO_MANY_REQUESTS`, conservar `extensions.code` y el `message` original si es una cadena con algún carácter distinto de espacio en blanco. Si falta, es de otro tipo, está vacío o contiene solo espacios en blanco, conservar el código y usar «No se pudo completar la operación.».

Para `INTERNAL_SERVER_ERROR` o un código desconocido o ausente, usar siempre `INTERNAL_SERVER_ERROR` y «Error interno.». Para fallos de red usar «No se pudo conectar con el servidor.» y para respuestas inválidas «Respuesta inválida del servidor.». Estos dos fallos locales carecen de `extensions`.
La seguridad de los mensajes esperados depende de que `formatError` en `src/graphql/seguridad.ts` cumpla las decisiones 30, 31, 33 y 34. El servidor normaliza códigos y evita revelar entradas, SQL y trazas. El cliente conserva el texto público sin duplicar la tabla del servidor. `textContent` evita interpretar HTML, pero no oculta información sensible si el servidor incumple el contrato.

## Riesgos y verificación

- Verificar la conservación del texto con un mensaje público simulado distinto del predeterminado. La revisión del servidor debe comprobar que `formatError` cumple su contrato.
- Una respuesta parcial puede corresponder a una mutación ya ejecutada. Conservar la interfaz y evitar reenvíos automáticos reduce el riesgo de duplicados.
- Un doble de `fetch` permite verificar las opciones de credenciales, pero no la persistencia real de la sesión. Cuando B integre el servidor y `yo`, comprobar la misma consulta sin sesión y con una cookie válida.
- Antes del primer rojo, coordinar con E la disponibilidad de Vitest, el entorno Node, la ubicación y extensión de las pruebas y su inclusión en `npm test`. La configuración sigue pendiente.
- D cargará el script por sus efectos en un entorno aislado, accederá a `globalThis.consultar` y simulará `fetch` sin DOM ni base real. Guardará las referencias globales previas, restaurará `fetch` tras cada caso y restablecerá `consultar` al finalizar la suite, eliminando la propiedad si antes no existía. Si se recarga por caso, deberá aislar también la caché de módulos. E comprobará la carga real en navegador con Playwright.

## Migración y coordinación pendiente

El primer cambio proporciona el cliente de forma aislada. Cada pantalla lo cargará antes de su script al migrarse. Hasta entonces siguen existiendo llamadas REST heredadas. Verificar al finalizar la migración que solo `graphql.js` usa `fetch`.

Acordar con B y C cómo centralizar la subida de archivos y el token CSRF de la decisión 17, incluida la ruta efectiva de subida. El contrato de `consultar` queda reservado para GraphQL. Ninguna excepción REST se implementa en este cambio.
