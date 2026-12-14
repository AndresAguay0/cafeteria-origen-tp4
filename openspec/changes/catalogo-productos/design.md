# Design

## Context

El esquema declara dos consultas públicas. En `src/services/catalogo.service.ts`, `listar` ya filtra activos y parametriza tipo, variedad y búsqueda. `obtener` permite inactivos. Conservar su validación previa al acceso a la base (CA-22). Si `Number(id)` no es un entero seguro positivo, devolver `null` sin errores ni consultas. Ambos calculan el precio. Las pruebas REST en `tests/productos.test.ts` usan 20 productos y esperan 404 para un ID ausente. `tests/catalogo-seguridad.test.ts` cubre entradas maliciosas en tipo e ID.

## Goals / Non-Goals

Reutilizar el servicio y mantener los resolvers delgados y tipados con Code Generator. Quedan fuera las mutaciones, la consulta de variedades, los pedidos, los cambios de esquema, el frontend y la infraestructura de servidor.

## Decisions

### 1. Decisión propuesta para revisión en el PR — límite público

Aceptar enteros de 1 a 100 inclusive. Aplicar 50 tanto por omisión como ante `null` explícito, que GraphQL distingue de la omisión. Validar antes de llamar al servicio. Rechazar 0, negativos y valores superiores a 100 con `extensions.code = BAD_USER_INPUT` y el mensaje fijo «Los datos enviados no son válidos.» (decisiones 9, 30 y 31). Recortar el valor ocultaría errores del cliente.

### 2. Decisión propuesta para revisión en el PR — visibilidad del detalle

Agregar a `obtener` una opción explícita para exigir `activo = true` en SQL al resolver `producto(id)`. Conservar el comportamiento previo al omitir esa opción. Así se evita cambiar otros consumidores y se obtiene la misma respuesta pública para inactivos e inexistentes, `null` sin errores. Filtrar solo en el listado permitiría acceder por ID a productos retirados.

### 3. Filtros y orden

Traducir EXPRESO, FILTRADO y PASTELERIA a espresso, filtrado y pasteleria (decisión 11). Mapear origen a variedad exacta y texto a la búsqueda parcial existente con ILIKE sobre nombre o descripción. Tratar `filtro: null` y cada campo nulo como omitidos, conservando los demás filtros (CA-23). Combinar con AND, agrupando el OR de texto.

Extender `listar` con precioMax y límite opcionales. Usar fragmentos SQL fijos y parámetros posicionales para todos los valores, incluido LIMIT. Aplicar `COALESCE(gramos, 0) * precio_por_gramo + precio_base <= precioMax` con el máximo como parámetro, incluso si vale cero (decisión 19). Ordenar por tipo, variedad NULLS FIRST e id antes de limitar. Esto evita traer filas de más o descartar coincidencias al recortar en memoria. REST conserva su listado sin límite implícito.

### 4. Representación común

Reutilizar el precio de `calcularPrecio` del servicio en ambas respuestas. Un adaptador común convierte el tipo al enum, tamano a tamanio, gramos a gramosCafe y los importes a enteros precioBase y precioPorGramo. Conservar id, nombre y descripcion. Formar variedad con nombre y descripción de `NOTAS_ORIGEN` o devolver null si falta variedad (decisiones 20 y 25). Evitar consultas por fila y cálculos duplicados.

## Risks / Trade-offs

- Divergencia entre SQL y precio mostrado → probar el máximo exacto y un peso menos, con y sin gramos.
- El catálogo inicial oculta errores de límite → usar más de 100 activos en datos aislados y restaurarlos al terminar.
- Dependencia de servidor-graphql → verificar la integración antes del ciclo TDD. Una falla de arranque no demuestra un criterio en rojo.
- Regresión de consumidores compartidos → ejecutar las pruebas REST y de seguridad existentes sin modificarlas.

## Migration Plan

La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Sin migración de datos. Integrar los resolvers en el registro existente tras la aprobación. Para revertir, retirar su registro y las extensiones opcionales del servicio en el mismo cambio.
