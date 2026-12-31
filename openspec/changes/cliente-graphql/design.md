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

El script clásico `src/public/js/graphql.js` publicará únicamente `globalThis.consultar(operacion, variables)` y `globalThis.subirImagen(entrada, csrfToken)`.
Las funciones auxiliares permanecerán privadas. Se conserva la carga actual de scripts sin convertir las pantallas a módulos ES ni agregar exportaciones exclusivas para pruebas.

Cada llamada a `consultar` hará un único `fetch` a `/graphql` con POST, JSON y credenciales `same-origin`. El navegador gestiona la cookie `sid` HttpOnly. El cliente no la lee ni la copia.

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

### Transporte REST de imágenes (CA-13 a CA-17)

- `consultar` permanece reservado exclusivamente para GraphQL.
- `subirImagen(entrada, csrfToken)` utiliza únicamente POST `/api/admin/imagenes`.
- El cuerpo JSON contiene exclusivamente `nombre` y `contenidoBase64`.
- La solicitud utiliza `credentials: 'same-origin'`, `Content-Type: application/json` y `X-CSRF-Token`.
- El panel obtiene el token mediante la operación nombrada `query ObtenerCsrfToken { csrfToken }`, conforme a la decisión 17.
- Se rechazan tokens ausentes, no textuales, vacíos, compuestos exclusivamente por espacios o con caracteres de control.
- El cliente no obtiene ni renueva automáticamente el token.
- El éxito requiere HTTP 201, una URL relativa de imagen autorizada bajo `/uploads/` y una cantidad entera de bytes entre 1 y 716800.
- Los rechazos HTTP 401 y 403 se identifican respectivamente mediante
  `UNAUTHENTICATED` y `FORBIDDEN`, sin copiar detalles internos de la respuesta REST.
- Los demás fallos utilizan mensajes públicos controlados.
- No se realizan reintentos automáticos ni se persiste el token.
- El panel controla la generación de sesión, los permisos, la selección vigente del archivo y las operaciones pendientes.
- La validación definitiva de la imagen y del token corresponde
  al servidor.

## Riesgos y verificación

- Verificar la conservación del texto con un mensaje público simulado distinto del predeterminado. La revisión del servidor debe comprobar que `formatError` cumple su contrato.
- Una respuesta parcial puede corresponder a una mutación ya ejecutada. Conservar la interfaz y evitar reenvíos automáticos reduce el riesgo de duplicados.
- Un doble de `fetch` permite verificar las opciones de credenciales, pero no la persistencia real de la sesión. Cuando B integre el servidor y `yo`, comprobar la misma consulta sin sesión y con una cookie válida.
- Antes del primer rojo, coordinar con E la disponibilidad de Vitest, el entorno Node, la ubicación y extensión de las pruebas y su inclusión en `npm test`. La configuración sigue pendiente.
- D cargará el script por sus efectos en un entorno aislado, accederá a `globalThis.consultar` y `globalThis.subirImagen`, y simulará `fetch` sin DOM ni base real. Guardará las referencias globales previas, restaurará `fetch` tras cada caso y restablecerá `consultar` y `subirImagen` al finalizar la suite, eliminando las propiedades que antes no existían. Si se recarga por caso, deberá aislar también la caché de módulos. E comprobará la carga real en navegador con Playwright.

## Migración y coordinación pendiente

El primer cambio proporciona el cliente de forma aislada. Cada pantalla lo cargará antes de su script al migrarse. Hasta entonces siguen existiendo llamadas REST heredadas. Verificar al finalizar la migración que solo `graphql.js` usa `fetch`.

La ampliación del cliente incorpora exclusivamente el transporte REST de imágenes acordado en frontend-admin, imagenes-ruta y migracion-csrf-token-graphql. La integración requiere aprobación del equipo antes de iniciar los ciclos TDD correspondientes.

El contrato de `consultar` continúa reservado para GraphQL. No se incorpora un cliente REST genérico ni se habilitan otras rutas administrativas.

## 6. Ampliación del transporte para imágenes

- [ ] 6.1 Validar y obtener aprobación de la ampliación documental de cliente-graphql antes de modificar pruebas o implementación.

- [ ] 6.2 Rojo — CA-13, CA-14 y CA-17. Verificar las funciones globales autorizadas, la ruta fija, el método POST, los encabezados, las credenciales, los campos permitidos y el bloqueo de solicitudes sin token válido. Adaptar CA-1 al contrato aprobado.

- [ ] 6.3 Verde — CA-13, CA-14 y CA-17. Implementar subirImagen en graphql.js sin modificar el comportamiento de consultar.

- [ ] 6.4 Rojo — CA-15 y CA-16. Probar confirmaciones válidas, respuestas inválidas, rechazos HTTP, errores de red y ausencia de reintentos automáticos.

- [ ] 6.5 Verde — CA-15 y CA-16. Implementar la validación de respuestas y el tratamiento seguro de errores REST.

- [ ] 6.6 Verificar los criterios CA-1 a CA-17, TypeScript, OpenSpec estricto y las regresiones del cliente GraphQL.

- [ ] 6.7 Coordinar la integración con frontend-admin CA-37 y CA-38 y migracion-csrf-token-graphql CA-30.