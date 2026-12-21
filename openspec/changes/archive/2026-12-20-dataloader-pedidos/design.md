# Diseño de lecturas por solicitud

## Contexto y dependencias pendientes

En esta rama, `src/graphql/loaders.ts` está vacío, `crearContexto` devuelve usuario, req y res, y `dataloader` aún no figura en package.json. Prever su incorporación al implementar con aprobación. Los contratos siguientes están definidos en changes en curso. Verificar su disponibilidad antes de integrar.

| Cambio | Reutilización |
| --- | --- |
| [servidor-graphql](../archive/2026-12-17-servidor-graphql/design.md) | Apollo sobre Express, contexto por solicitud, tipos generados y formatError |
| [catalogo-productos](../archive/2026-12-17-catalogo-productos/design.md) | Adaptador de Producto y precio actual. El catálogo público solo muestra activos |
| [crear-pedido](../archive/2026-12-18-crear-pedido/design.md) | Líneas repetidas y productos ya leídos dentro de la transacción |
| [consulta-pedido](../archive/2026-12-19-consulta-pedido/design.md) | obtenerConItems, adaptación del pedido y lectura histórica por lote de CA-11 |
| [gestion-pedidos](../archive/2026-12-19-gestion-pedidos/design.md) | Listado compartido, filtros, estados, orden y lecturas agrupadas de ítems y productos |

### Qué pruebas pueden comenzar

- **Unitarias independientes.** Con dobles de los servicios se pueden iniciar las pruebas de correspondencia, claves compuestas, agrupación, ausencia de productos e invalidación sin Apollo, PostgreSQL ni los cinco changes integrados. Las pruebas que instancien DataLoader requieren disponer del paquete. Las que ejerciten la fábrica real requieren además su implementación para pasar a GREEN.
- **Integración.** Las solicitudes HTTP requieren servidor-graphql con contexto y resolvers conectados. CA-13 necesita además PostgreSQL, dataloader, el listado de gestion-pedidos, las lecturas históricas de consulta-pedido y la adaptación de catalogo-productos. CA-14 requiere además de servidor, base y loaders las transiciones de gestión y Mesa.pedidos integrado con consulta-pedido. Preparar filas directamente permite probar ambos sin esperar a crear-pedido. Ese cambio bloquea la regresión de creación real y su respuesta transaccional. La verificación completa requiere todas las integraciones.

## Objetivo y límites

Coordinar lecturas de campos relacionados. Conservar las consultas raíz por ID sin agrupar alias, los contratos de mutación y el SDL. Fragmento de `src/graphql/schema.graphql` con operaciones y tipos ajenos omitidos.

```graphql
type Query {
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limit: Int = 50): [Pedido!]!
  producto(id: ID!): Producto
}
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
type Pedido {
  id: ID!
  mesa: Mesa
  cliente: String
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String!
}
type ItemPedido {
  producto: Producto!
  cantidad: Int!
  subtotal: Int!
}
type Mesa {
  numero: Int!
  pedidos(estado: EstadoPedido, limit: Int = 50): [Pedido!]!
}
```

## Decisiones

### Ciclo de vida y claves

Crear los DataLoader tipados en cada invocación de crearContexto. Compartirlos entre resolvers de esa solicitud y descartarlos al finalizar. Evitar instancias de módulo y caché por sesión. Mantener TypeScript estricto sin `any`. Encolar cargas hermanas antes de esperarlas para evitar que un bucle secuencial fragmente los lotes.

| Lectura | Clave normalizada | Resultado por posición |
| --- | --- | --- |
| Ítems | ID de pedido | Líneas en orden de origen o lista vacía |
| Producto histórico | ID de producto | Producto asociado, incluso inactivo |
| Pedidos de mesa | Tupla de número, estado y límite efectivos | Lista filtrada por mesa o lista vacía |

Usar una clave de caché por valor para la tupla. Deduplicar IDs para SQL, indexar filas y recorrer las claves originales al devolver resultados. Conservar exactamente una salida por clave. Ordenar las líneas persistidas por pedido e ID de línea para reproducir la secuencia de inserción. Una referencia de producto rota vulneraría la clave foránea y Producto!, por lo que constituye un fallo interno. En CA-12 simular el faltante con un doble de lectura, sin alterar la clave foránea. Devolver un error individual en la posición ausente y conservar las demás. Comprobar el orden en el lote y por separado el error saneado al propagarse hasta data por los campos no anulables. Una falla general rechaza el lote completo.

### Servicios y campos

Usar los lotes de los servicios con parámetros de arreglo como `ANY($1::int[])`. Evitar consultas para conjuntos vacíos. Reutilizar datos completos que ya trae el padre. En particular, conservar las líneas de obtenerConItems y los productos de crearPedido, sin releer dentro de otra conexión. No ejecutar obtenerConItems por cada cabecera de un listado. Separar productos históricos del catálogo público y de la validación de activos de la creación. Mantener subtotal por precio unitario guardado y total persistido.

Derivar Mesa.numero del texto de pedidos.mesa y devolver null para retiro (decisiones 12 y 23). Para Mesa.pedidos, normalizar estado nulo u omitido a ausencia de filtro y límite nulo u omitido a 50. Admitir de 1 a 100. Agrupar por estado y límite por tanda. Extender el listado común de gestión para aceptar varias mesas como texto parametrizado, reutilizando filtros y traducción de estados. Filtrar antes de numerar filas con `row_number() over (partition by mesa order by id desc)`. Aplicar el límite ligado por partición y ordenar cada salida por ID descendente. Un límite global dejaría mesas incompletas.

### Permisos y errores

Ejecutar requerirRol en Query.pedidos y Mesa.pedidos antes de acceder al loader incluso ante un acierto de caché. Aplicar tieneRol en Pedido.cliente en cada recorrido. Admitir BARISTA, MOZO y ADMIN. El resto recibe cliente null sin error. Conservar pedido(id) público y null sin error por ausencia o ID fuera de dominio tras la coerción.

| Caso | extensions.code | Mensaje de formatError |
| --- | --- | --- |
| Lista sin sesión | UNAUTHENTICATED | Necesitás iniciar sesión. |
| Lista con CLIENTE | FORBIDDEN | No tenés permisos para esta operación. |
| Mesa de entrada fuera de 1 a 20, límite inválido o coerción inválida | BAD_USER_INPUT | Los datos enviados no son válidos. |
| Fallo imprevisto de lectura | INTERNAL_SERVER_ERROR | Error interno. |

Respetar la nulabilidad. Un error en Mesa.pedidos alcanza mesa y uno en Query.pedidos alcanza data. Excluir SQL, trazas y datos de entrada.

## Medición de CA-13

```graphql
query MedirPedidos {
  pedidos(limit: 20) {
    id
    items { cantidad subtotal producto { id nombre } }
    mesa { numero }
  }
}
```

Preparar los 20 pedidos más recientes y autenticar antes de medir. Ejecutar una solicitud HTTP real a /graphql en serie y comparar la respuesta completa con los datos preparados. Reutilizar el aislamiento y limpieza de tests/helpers.ts. Las pruebas REST de pedidos y las unitarias de autorización por sí solas no recorren este grafo.

Instrumentar en la prueba un único nivel de ejecución de pg, por ejemplo Client.query para los clientes del pool, incluyendo las llamadas que pasan por db.query. Comprobar la instrumentación con una lectura conocida y reiniciar el contador. Activarlo justo antes de la solicitud y detenerlo al recibir la respuesta. Restaurar siempre el método en la limpieza, incluso si falla la prueba.

Contar cada ejecución de una sentencia del grafo, aunque repita texto o parámetros. Contar un JOIN una vez. Evitar sumar de nuevo la delegación de db.query a pool.query. Registrar todas las ejecuciones de la solicitud y descontar únicamente las identificadas como ajenas, como sesión o inicialización de conexión. Incluir toda lectura auxiliar del grafo. Dejar preparación, control, login y limpieza fuera de la ventana. Rechazar un contador en cero.

El listado requiere una lectura de cabeceras que ya incluye mesa, una de líneas para todos los pedidos y una de productos para todos los IDs distintos. De allí surge el máximo de tres. Una combinación de lecturas puede reducirlo. La selección adicional Mesa.pedidos se verifica en CA-6 y CA-7 por separado.

## Invalidación dentro de la solicitud (CA-14)

Después de confirmar la escritura y antes de resolver los campos de respuesta, invalidar en el contexto actual las listas de la mesa afectada para todos los límites almacenados, sin filtro y con los estados anterior y nuevo que correspondan. Incluir listas vacías porque puede cambiar su composición. Al crear un pedido con mesa, considerar el estado inicial. No publicar cambios sin confirmar ni alterar la respuesta anterior.

Para la prueba usar una mesa con solo dos pedidos pendientes. Ejecutar cambiarEstadoPedido primero sin alias y después con un alias. En cada selección de mesa usar pedidos sin filtro y dos alias para PENDIENTE y EN_PREPARACION, todos con límite 2. Son cinco alias en total (decisión 36). Comparar IDs y estados y observar que las claves afectadas se vuelven a cargar después de confirmar. El máximo de CA-13 corresponde exclusivamente al listado original.

## Riesgos e integración

La caché podría ocultar cambios de estado. Conservar la fila de RETURNING y descartar entradas afectadas por escrituras confirmadas antes de reutilizarlas en la misma solicitud. Verificar las regresiones de los cambios previos. Para revertir, desconectar los loaders y conservar las lecturas por lote de los servicios. No se requieren migraciones.
