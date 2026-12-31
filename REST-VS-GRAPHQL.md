# REST vs. GraphQL — Cafetería Origen

## Objetivo

Comparar experimentalmente las peticiones HTTP y los datos transferidos por la pantalla administrativa de pedidos antes y después de la migración a GraphQL.

## Versiones comparadas

| Versión | Referencia | Commit |
| --- | --- | --- |
| REST | TP4 original, master | `d13b5c0` |
| GraphQL | Versión integrada, dev | `2956223` |

Las versiones se ejecutaron mediante copias de trabajo independientes de Git, utilizando sus respectivos archivos de bloqueo de dependencias y sin modificar el código fuente.

## Entorno de medición

- Fecha: 21/12/2026.
- Windows, Node.js 22 y PostgreSQL 16.16.
- Chrome DevTools, pestaña Network.
- Filtro Fetch/XHR.
- Caché deshabilitada.
- Sin simulación de limitaciones de red.
- Servidor HTTP local en 127.0.0.1:45002.
- PostgreSQL independiente en 127.0.0.1:55433.
- Base descartable `origen_comparacion`.
- Rol PostgreSQL limitado.
- Ambas aplicaciones se ejecutaron secuencialmente sobre el mismo conjunto de datos.

Se inició directamente la aplicación Express para conservar los datos preparados y limitar la escucha a loopback, sin ejecutar el bootstrap habitual.

No se utilizaron datos reales ni se modificó la base destinada a testing automatizado.

## Datos utilizados

Se preparó un administrador de comparación, dos productos y tres pedidos ficticios con sus respectivos ítems.

| Mesa | Cliente | Estado en PostgreSQL | Total |
| --- | --- | --- | ---: |
| 1 | Cliente A | abierto | 1200 |
| 2 | Cliente B | abierto | 3600 |
| 3 | Cliente C | abierto | 3600 |

## Procedimiento

1. Iniciar la aplicación correspondiente.
2. Abrir el panel administrativo en una ventana de incógnito.
3. Configurar DevTools con los mismos filtros y opciones.
4. Limpiar el registro de peticiones antes del login.
5. Autenticarse como administrador.
6. Acceder a la sección Pedidos.
7. Registrar las peticiones, el volumen transferido y los tiempos observados.
8. Inspeccionar específicamente la respuesta del listado de pedidos.

No se modificaron los pedidos durante el recorrido.

## REST

El frontend utiliza una API organizada mediante endpoints asociados a recursos.

Para obtener el listado:

```http
GET /api/pedidos
```

Ejemplo de un pedido devuelto:

```json
{
  "id": 3,
  "mesa": "3",
  "cliente": "Cliente C",
  "estado": "abierto",
  "total": "3600.00",
  "creado_en": "2026-12-21T08:34:09.911Z"
}
```

La respuesta contiene los tres pedidos dentro de un objeto `pedidos`.

Durante el recorrido también se observaron peticiones correspondientes al login, productos, usuarios, facturación y reportes.

## GraphQL

El frontend utiliza un endpoint común para realizar las operaciones GraphQL.

```http
POST /graphql
```

Consulta utilizada por el panel:

```graphql
query ConsultarPedidosAdmin($limit: Int!) {
  pedidos(limit: $limit) {
    id
    mesa {
      numero
    }
    cliente
    estado
    total
    creadoEn
  }
}
```

Variables:

```json
{
  "limit": 50
}
```

Ejemplo de un pedido devuelto dentro de `data.pedidos`:

```json
{
  "id": "3",
  "mesa": {
    "numero": 3
  },
  "cliente": "Cliente C",
  "estado": "PENDIENTE",
  "total": 3600,
  "creadoEn": "2026-12-21T08:34:09.911Z"
}
```

GraphQL permite especificar los campos requeridos y representa los datos según los tipos definidos por el esquema.

Se observaron tres peticiones GraphQL durante el recorrido completo.

## Resultados experimentales

| Métrica | REST | GraphQL |
| --- | ---: | ---: |
| Peticiones totales Fetch/XHR | 10 | 3 |
| Peticiones específicas del listado | 1 | 1 |
| Transferencia total | 10,5 kB | 3,4 kB |
| Transferencia del listado | 1,2 kB | 1,3 kB |
| Tiempo observado del listado | 73 ms | 5 ms |
| Pedidos devueltos | 3 | 3 |
| Estado HTTP del listado | 200 | 200 |

Reducción de peticiones:

`(10 - 3) / 10 × 100 = 70 %`

Reducción aproximada del volumen total transferido:

`(10,5 - 3,4) / 10,5 × 100 = 67,6 %`

Los tamaños corresponden a los valores mostrados en DevTools, incluyendo el redondeo de la herramienta.

## Análisis

La implementación GraphQL redujo el número de peticiones y el volumen total transferido durante el recorrido medido.

Sin embargo, ambas versiones resolvieron el listado de pedidos mediante una única petición. La respuesta individual de GraphQL presentó una transferencia ligeramente superior, por lo que no se observó una reducción específica del tamaño de esa operación.

La mejora global está relacionada tanto con la migración a GraphQL como con la estrategia de carga de datos del frontend. La versión REST solicita información de otras secciones administrativas al iniciar sesión, mientras que la implementación GraphQL realiza una carga más acotada durante el recorrido observado.

GraphQL permite seleccionar los campos necesarios, aplicar límites y representar relaciones mediante objetos anidados. REST define la estructura de la respuesta en el servidor.

También se observan diferencias de representación entre ambas APIs:

- Identificador numérico en REST e identificador serializado como texto en GraphQL.
- Mesa representada como texto en REST y como objeto en GraphQL.
- Estado `abierto` representado como `PENDIENTE` en GraphQL.
- Total decimal serializado como texto en REST y como número en GraphQL.
- Campo `creado_en` en REST y `creadoEn` en GraphQL.

Estas diferencias no alteraron los pedidos ni los importes visibles durante la medición.

### Caché HTTP

En REST, las respuestas a GET se pueden reutilizar por URL según las directivas de `Cache-Control`. Con `ETag`, una petición condicional puede recibir un 304 y reutilizar el cuerpo guardado. En GraphQL, el panel envía las consultas por POST a `/graphql`, por lo que la caché HTTP convencional tiene menos posibilidades de reutilizarlas. Las consultas de lectura también pueden enviarse por GET y aprovechar la caché HTTP cuando las directivas lo permiten. La medición se hizo con la caché deshabilitada.

### Códigos de estado HTTP

REST expresa el resultado con estados HTTP como 200 para una lectura exitosa, 401 cuando se requiere iniciar sesión y 404 cuando el recurso no existe. En GraphQL, una operación ejecutada puede devolver HTTP 200 con `errors` y datos parciales. El cliente consulta `errors[].extensions.code` para distinguir errores como `UNAUTHENTICATED`. Los rechazos previos a la ejecución también pueden usar estados HTTP, como 400 para una consulta inválida.

### Subida de archivos

En REST, una ruta dedicada puede recibir archivos mediante `multipart/form-data`. GraphQL no define una subida de archivos nativa y requiere un mecanismo adicional. Cafetería Origen conserva `POST /api/admin/imagenes` para la subida. El endpoint recibe JSON con la imagen en Base64 y exige una sesión ADMIN y el encabezado `X-CSRF-Token`.

## Seguridad

GraphQL requiere conservar las garantías de autenticación, autorización, validación de entradas, protección CSRF y consultas parametrizadas.

El endpoint común introduce además necesidades específicas de control de profundidad, costo, alias, batching, tamaño de las peticiones, introspección y tratamiento de errores.

La migración no sustituye los controles de seguridad previamente implementados para REST.

## Limitaciones

- Se realizó un recorrido exitoso medido por cada versión.
- Los tiempos observados no constituyen un benchmark estadístico.
- La muestra comprende tres pedidos ficticios.
- Los resultados corresponden a estas versiones y a sus respectivos frontends.
- No se midió directamente el número de consultas SQL ni se acredita la ausencia de N+1 mediante DevTools.
- La ejecución se realizó en un entorno local sin Docker.
- No puede atribuirse toda la reducción de tráfico exclusivamente al protocolo GraphQL.

## Conclusión

En el recorrido administrativo analizado, la implementación GraphQL logró una reducción del 70 % de las peticiones HTTP y aproximadamente un 67,6 % del volumen total transferido respecto de REST.

La consulta individual del listado mantuvo una única petición en ambas versiones. Los resultados muestran una mejora global de la implementación migrada, sin implicar que GraphQL sea necesariamente más rápido o transfiera menos información en todos los casos.

## Evidencia experimental

### REST

- [Peticiones y métricas en DevTools](docs/evidencias/rest-vs-graphql/rest-network.png)
- [Respuesta JSON del listado de pedidos](docs/evidencias/rest-vs-graphql/rest-response.png)

### GraphQL

- [Peticiones y métricas en DevTools](docs/evidencias/rest-vs-graphql/graphql-network.png)
- [Consulta ConsultarPedidosAdmin y variables](docs/evidencias/rest-vs-graphql/graphql-payload.png)
- [Respuesta JSON del listado de pedidos](docs/evidencias/rest-vs-graphql/graphql-response.png)
