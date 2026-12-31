# Design

## Context

Ver `proposal.md` (Why) y `specs/reportes/spec.md` (requisitos CA-1 a CA-13).

Estado actual (`dev`, `b2bdc1a`):
- El esquema declara las cuatro queries, pero `src/graphql/resolvers/query.ts` no las tiene y `src/graphql/resolvers/reporte.ts` está vacío.
- `src/services/reportes.service.ts` tiene `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`, sin filtros. Solo las usa `src/routes/reportes.routes.ts`.
- PostgreSQL devuelve `SUM`, `COUNT` y `AVG` como texto, y el REST los manda así.
- `reportePorOrigen` ya resuelve el período en hora de Argentina y su validación (`esquemaFecha` en `query.ts`).
- `pedidos.total` es `NUMERIC(12, 2)`. Hoy ningún pedido tiene centavos.

## Goals / Non-Goals

**Goals:**
- Los cuatro reportes por GraphQL, solo para ADMIN, con período opcional.
- Los mismos números que el REST cuando no hay filtros.
- Un solo cálculo por reporte: GraphQL y REST usan la misma función.

**Non-Goals:**
- Cambiar `src/routes/`, el esquema, la base o las dependencias.
- Cambiar la consulta de `reportePorOrigen`.

## Decisions

### 1. Resolvers

En `query.ts`, las cuatro operaciones siguen el mismo orden que `reportePorOrigen`: `requerirRol(ctx, 'ADMIN')`, `validar(...)` y la llamada al service. Así el rol se controla antes que la entrada (CA-1 y CA-2).

- `facturacion` y `masVendido` devuelven el resultado del service.
- `cantidadVendidaPorTipo` convierte el objeto `{ tipo: unidades }` en una lista, sin cambiar el orden.
- `ticketPromedio` devuelve el promedio redondeado.

En `reporte.ts` van los resolvers de los tipos `Facturacion`, `CantidadPorTipo` y `ProductoMasVendido`, que pasan los textos de PostgreSQL a número y traducen `tipo`. Se registran en `index.ts`.

**Alternativa descartada:** convertir los números en el service. Cambiaría las respuestas del REST, que hoy son texto.

### 2. Período en el service

Cada función recibe un parámetro opcional, `{ desde, hasta }`. El REST la sigue llamando sin argumentos. Las cuatro consultas filtran igual que `reportePorOrigen`, y un filtro `null` no limita:

```sql
WHERE ($1::date IS NULL OR p.creado_en >= ($1::date::timestamp AT TIME ZONE $3))
  AND ($2::date IS NULL OR p.creado_en < (($2::date + 1)::timestamp AT TIME ZONE $3))
```

- `$3` es la constante `ZONA_HORARIA`, que ya existe.
- El filtro se escribe completo en cada consulta, sin armar el SQL con fragmentos: todo el texto queda fijo y los valores van siempre como parámetros.
- `cantidadVendidaPorTipo` y `masVendido` suman un `JOIN` con `pedidos`. No cambia los resultados sin filtros: todo ítem tiene un pedido, porque `pedido_id` es obligatorio y tiene clave foránea.
- `pedidos.creado_en` admite `NULL`. Un pedido sin fecha cuenta solo si no hay filtros, igual que en `reportePorOrigen`.

### 3. Orden y desempate

- `masVendido`: `ORDER BY unidades DESC, pr.id`.
- `cantidadVendidaPorTipo`: `ORDER BY unidades DESC, pr.tipo`. El orden alfabético de los valores de la base es el mismo que el de los del enum.

El REST usa las mismas funciones, así que también queda con el orden fijo. Sus tests no dependen de eso.

### 4. Redondeo

`Math.round` sobre el número, en el resolver: `facturado` y `ticketPromedio` son `Int`, y un valor con decimales haría fallar la respuesta. Los totales no son negativos, así que un resultado terminado en ,5 sube (CA-7). El REST sigue devolviendo los decimales.

### 5. Validación

`esquemaReportePorOrigen` ya valida el período. Las fechas y el control de `desde <= hasta` se sacan a una parte común, y los cuatro reportes usan solo esa. El comportamiento de `reportePorOrigen` no cambia: lo cubren CA-17 a CA-21 de `administracion`.

### 6. Traducción del tipo

`src/graphql/tipoProducto.ts`, nuevo, con la tabla de la dec. 11: `espresso` a `EXPRESO`, `filtrado` a `FILTRADO` y `pasteleria` a `PASTELERIA`. No alcanza con pasar a mayúsculas, porque `espresso` y `EXPRESO` se escriben distinto.

Va en su propio archivo para que `catalogo-productos` la reutilice y agregue la traducción inversa, que este change no necesita.

### 7. Tests

Dos archivos nuevos, con `node:test` y la app real. Los tests se nombran `CA-N: <comportamiento>`, uno por criterio.
- `tests/reportes-graphql.test.ts` (`npm test`): CA-3 a CA-12. Son 10.
- `tests/seguridad-reportes-graphql.test.ts` (`test:seguridad`): CA-1, CA-2 y CA-13. Son 3.

Cómo se arman:
- **Sesiones:** en el `Map` `sesiones`, con un usuario que no está en la base. No hay logins.
- **Pedidos:** se insertan por SQL con un `cliente` propio, `total` explícito y `creado_en` en junio de 2001. `administracion` usa mayo de 2001, y los demás pedidos son de 2026. Cada test usa sus propios días, con `-03:00` explícito. Se borran al terminar por cliente, y sus ítems en cascada.
- **Productos:** se insertan por SQL, con nombres `sec_rep_*` e inactivos, para que no aparezcan en el catálogo. Se borran después de los pedidos.
- **CA-11:** inserta los pedidos en 2000, antes que todos los demás, y los borra al terminar el test. Lo esperado con `desde` se calcula restando los del primer día al total sin filtros. Las cantidades del segundo y el tercer día superan todo lo vendido en la base, para que `masVendido` sea un producto de prueba.
- **CA-12:** compara con las rutas del REST en el mismo momento. Las suites corren de a un archivo por vez, así que nadie crea pedidos en el medio.

La referencia `approved-node-selections.json` pasa de 9 a 10 en `functional`, de 11 a 12 en `security` y de 22 a 24 en `root`. Si antes se integra otro change con suites, se suma sobre esos números.

## Risks / Trade-offs

- **El REST sigue abierto:** `/api/reportes` muestra la facturación sin sesión, aunque la dec. 13 pide ADMIN. Cerrarlo rompería los tests funcionales actuales. Se resuelve al retirar el REST.
- **Tipo desconocido:** ni la base ni el alta de productos por REST validan `tipo`. Si se vende un producto con otro valor, `cantidadVendidaPorTipo` responde `INTERNAL_SERVER_ERROR`, y `masVendido` también si ese producto es el más vendido. Hoy solo existen los tres tipos válidos.
- **Montos grandes:** `Int` llega a 2.147.483.647. Si `facturado` lo supera, la respuesta es `INTERNAL_SERVER_ERROR`. Hoy la base suma 3.731.040. `reportePorOrigen` tiene el mismo límite.
- **Cancelados:** suman como ingresos (dec. 53). Si el grupo decide excluirlos, hay que cambiar también la dec. 46.
- **Archivos compartidos:** `catalogo-productos` y pedidos también modifican `query.ts`, y `graphql-codegen`, `package.json`. Quien integre segundo tiene que conservar las dos partes.

## Open Questions

Ninguna.
