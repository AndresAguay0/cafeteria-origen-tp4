# Diseño de la consulta de variedades

## Contexto

El diseño archivado de `catalogo-productos` excluyó esta consulta. El SDL ya declara `variedades: [Variedad!]!` sin argumentos, con `nombre: String!` y `descripcion: String!`. Falta el resolver. El panel usa el campo en CA-11 de `frontend-admin`.

## Objetivos y alcance

Resolver los cinco criterios en el registro actual de consultas y conservar la representación del catálogo para orígenes válidos. Se mantienen el adaptador de productos, las validaciones de escritura, los permisos de otras operaciones y los contratos de PostgreSQL y GraphQL.

## Decisiones

### Lectura y representación (CA-1 y CA-2)

En `crearResolversQuery` de `src/graphql/resolvers/query.ts`, tipar la respuesta con el tipo GraphQL `Variedad` generado y comprobar su compatibilidad con `QueryResolvers`, sin `any`. Llamar una vez por resolución a `catalogo.variedades()` sin argumentos. El servicio devuelve `Promise<string[]>` mediante `SELECT DISTINCT variedad FROM productos WHERE variedad IS NOT NULL ORDER BY variedad`.

Transformar cada nombre en un objeto con el nombre original y la nota de `src/catalogo.ts` (decisión 20), como hace `productoAGraphQL` para variedades válidas. El mapeo conserva el orden y produce `[]` si el servicio no devuelve nombres. No repetir SQL, deduplicar, reordenar, limitar ni consultar por fila. Derivar las opciones de `productos` excluiría inactivos y aplicaría el límite del listado. Enumerar las claves de las notas incluiría orígenes ausentes. Durante la transición, `GET /api/productos/variedades` devuelve un objeto con la propiedad `variedades` de tipo `string[]`. Su comprobación queda fuera de la tarea 4.1 conforme a la consigna de migración. Mientras la ruta siga vigente, conserva su comportamiento y el retiro de la comprobación no autoriza modificarlo.

### Acceso y panel (CA-3 y CA-4)

El contrato archivado de `autorizacion` y el SDL sitúan la consulta entre las públicas. Resolverla sin exigir sesión ni rol, manteniendo los controles generales de Apollo. La restricción ADMIN corresponde al panel. Ejecutar contra el registro real la operación de `src/public/js/admin.js` con la variable `limit` igual a 50.

```graphql
query ConsultarProductosAdmin($limit: Int!) {
  productos(limit: $limit) { id nombre tipo variedad { nombre } precio }
  variedades { nombre }
}
```

### Inconsistencia persistida (CA-5, propuesta pendiente de aprobación del equipo)

El tipo de dominio admite Brasil, Colombia y Etiopía. Las altas y ediciones validan las claves de `NOTAS_ORIGEN` (decisión 55), pero la columna es texto sin restricción de dominio. Antes de indexar el mapa, comprobar mediante una guarda tipada que cada nombre sea una clave propia. Una aserción de TypeScript no comprueba los valores leídos.

Ante una clave desconocida, interrumpir el mapeo con un error interno genérico. La inconsistencia pertenece a los datos almacenados y no es un error de entrada del cliente. Delegar en `formatError` (decisiones 30 y 31) para devolver únicamente el mensaje «Error interno.» y `extensions.code` igual a `INTERNAL_SERVER_ERROR`. La nulabilidad de la raíz propaga el fallo hasta `data: null`. Comprobar el dominio al resolver la lista evita que la selección de solo nombres del panel oculte el problema.

## Riesgos y pruebas

- Un resolver ausente también puede producir un error interno. Para CA-5, usar Vitest con un doble tipado de `catalogo.variedades` que devuelva una lista mixta. Verificar la llamada al doble y la respuesta completa de Apollo con ambas selecciones. No persistir la inconsistencia.
- Un doble que ya entrega nombres distintos no acredita el filtrado SQL. Verificar CA-1 con datos válidos en PostgreSQL aislado y contrastar el resultado con los nombres esperados. En Vitest comprobar además que se respeta una secuencia controlada del servicio. Usar el SDL, los resolvers y el formateador reales, contextos de prueba y dobles de servicios para las operaciones sin base. Mantener el bloqueo de PostgreSQL en Vitest y cerrar Apollo al finalizar.
- Aplicar la decisión 56 en toda prueba con base. Usar el entorno privado de testing local o Docker con `NODE_ENV=test`, base y usuario exclusivos sin privilegios sobre desarrollo ni producción. Verificar configuración, identidad efectiva, privilegios y reserva antes de escribir. Usar los mecanismos integrados de limpieza y siembra reproducible solo en testing. Respetar las condiciones de reserva y limpieza del README. Si faltan garantías, registrar el bloqueo de la ejecución afectada.
